import {nextDaily} from './daily';
import {DB, type Db} from '../db/db.module';
import {jobRuns, users} from '../db/schema';
import {and, desc, eq, gte, inArray, lt, sql} from 'drizzle-orm';
import {errorMessage, RealtimeService} from '@ex-operato/api-kit';
import type {Created, DailyAt, Job, JobEvent, JobRun, JobRunPage, JobRunQuery, JobSchedule, JobSummary, JobTrigger} from '@snake/shared';
import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';

const DAY_MS = 24 * 60 * 60_000;
const KEEP_MS = 14 * DAY_MS;
const KEEP_FAILED_MS = 90 * DAY_MS;
const DAILY_CHECK_MS = 30_000;
const DAILY_LATE_MS = 2 * 60 * 60_000;
const MAX_EVENTS = 100;
const RUN_PAGE = 50;

type RunRow = typeof jobRuns.$inferSelect;
type Target = Pick<JobEvent, 'userId' | 'homeId'>;

export class JobContext {
  readonly summary: JobSummary = {};
  readonly events: JobEvent[] = [];
  failures = 0;

  constructor(private readonly log: Logger) {}

  count(name: string, n = 1) {
    this.summary[name] = (this.summary[name] ?? 0) + n;
  }

  info(message: string, target: Target = {}) {
    this.add({level: 'info', message, ...target});
  }

  fail(message: string, target: Target = {}) {
    this.failures++;
    this.log.warn([message, target.userId && `user ${target.userId}`, target.homeId && `home ${target.homeId}`].filter(Boolean).join(' · '));
    this.add({level: 'error', message, ...target});
  }

  private add(event: JobEvent) {
    if (this.events.length < MAX_EVENTS) this.events.push(event);
  }
}

export type JobDefinition = JobSchedule & {
  key: string;
  name: string;
  description: string;
  run: (ctx: JobContext) => Promise<void>;
};

interface Entry {
  job: JobDefinition;
  timer?: Timer;
  nextAt?: number;
  running: boolean;
}

const toRun = (r: RunRow, startedBy: string | null = null): JobRun => ({
  id: String(r.id),
  job: r.job,
  trigger: r.trigger,
  status: r.status,
  startedBy,
  startedAt: r.startedAt.toISOString(),
  finishedAt: r.finishedAt?.toISOString() ?? null,
  summary: r.summary,
  events: r.events,
  error: r.error,
});

@Injectable()
export class JobService implements OnModuleInit, OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Jobs');
  private readonly entries = new Map<string, Entry>();

  constructor(
    @Inject(DB) private db: Db,
    private realtime: RealtimeService,
  ) {}

  register(job: JobDefinition) {
    if (this.entries.has(job.key)) throw new Error(`Duplicate job '${job.key}'`);
    this.entries.set(job.key, {job, running: false});
  }

  onModuleInit() {
    this.register({
      key: 'job-cleanup',
      name: 'Job History Cleanup',
      description: 'Deletes successful runs after 14 days and all other runs after 90 days.',
      everyMs: DAY_MS,
      run: ctx => this.cleanUp(ctx),
    });
  }

  async onApplicationBootstrap() {
    await this.db.update(jobRuns).set({status: 'interrupted', finishedAt: new Date()}).where(eq(jobRuns.status, 'running'));
    for (const entry of this.entries.values()) {
      const {everyMs, dailyAt} = entry.job;
      if (dailyAt) {
        entry.nextAt = await this.firstDaily(entry.job.key, dailyAt);
        const check = () => {
          const now = Date.now();
          if (now < entry.nextAt!) return;
          const late = now - entry.nextAt!;
          entry.nextAt = nextDaily(now, dailyAt);
          if (late <= DAILY_LATE_MS) this.startScheduled(entry);
        };
        entry.timer = setInterval(check, DAILY_CHECK_MS);
        check();
        continue;
      }
      const tick = () => {
        entry.nextAt = Date.now() + everyMs;
        this.startScheduled(entry);
      };
      entry.timer = setInterval(tick, everyMs);
      tick();
    }
  }

  private startScheduled(entry: Entry) {
    if (!entry.running) void this.start(entry, 'schedule').catch(e => this.log.warn(`${entry.job.key} did not start: ${errorMessage(e)}`));
  }

  private async firstDaily(key: string, at: DailyAt) {
    const now = Date.now();
    const recent = nextDaily(now - DAILY_LATE_MS, at);
    if (recent > now) return recent;
    const [ran] = await this.db
      .select({id: jobRuns.id})
      .from(jobRuns)
      .where(and(eq(jobRuns.job, key), gte(jobRuns.startedAt, new Date(recent))))
      .limit(1);
    return ran ? nextDaily(now, at) : recent;
  }

  onApplicationShutdown() {
    for (const entry of this.entries.values()) clearInterval(entry.timer);
  }

  async list(): Promise<Job[]> {
    const keys = [...this.entries.keys()];
    const [active, last, day] = await Promise.all([
      this.db.select().from(jobRuns).where(eq(jobRuns.status, 'running')),
      Promise.all(
        keys.map(key =>
          this.db
            .select()
            .from(jobRuns)
            .where(and(eq(jobRuns.job, key), sql`${jobRuns.status} <> 'running'`))
            .orderBy(desc(jobRuns.id))
            .limit(1),
        ),
      ),
      this.db
        .select({
          job: jobRuns.job,
          succeeded: sql<number>`count(*) filter (where ${jobRuns.status} = 'succeeded')::int`,
          failed: sql<number>`count(*) filter (where ${jobRuns.status} not in ('succeeded', 'running'))::int`,
        })
        .from(jobRuns)
        .where(and(inArray(jobRuns.job, keys), gte(jobRuns.startedAt, new Date(Date.now() - DAY_MS))))
        .groupBy(jobRuns.job),
    ]);
    return [...this.entries.values()].map(({job, nextAt}, i) => {
      const current = active.find(r => r.job === job.key);
      const latest = last[i]?.[0];
      const counts = day.find(d => d.job === job.key);
      return {
        key: job.key,
        name: job.name,
        description: job.description,
        ...(job.dailyAt ? {dailyAt: job.dailyAt} : {everyMs: job.everyMs}),
        nextRunAt: nextAt ? new Date(nextAt).toISOString() : null,
        current: current ? toRun(current) : null,
        last: latest ? toRun(latest) : null,
        day: {succeeded: counts?.succeeded ?? 0, failed: counts?.failed ?? 0},
      };
    });
  }

  async runs(key: string, q: JobRunQuery): Promise<JobRunPage> {
    this.entry(key);
    const rows = await this.db
      .select({run: jobRuns, startedBy: users.displayName})
      .from(jobRuns)
      .leftJoin(users, eq(users.id, jobRuns.startedBy))
      .where(
        and(
          eq(jobRuns.job, key),
          q.before ? lt(jobRuns.id, Number(q.before)) : undefined,
          q.status ? eq(jobRuns.status, q.status) : undefined,
          q.trigger ? eq(jobRuns.trigger, q.trigger) : undefined,
        ),
      )
      .orderBy(desc(jobRuns.id))
      .limit(RUN_PAGE + 1);
    const items = rows.slice(0, RUN_PAGE).map(r => toRun(r.run, r.startedBy));
    return {items, before: rows.length > RUN_PAGE ? items.at(-1)!.id : null};
  }

  async runNow(key: string, adminId: string): Promise<Created> {
    const entry = this.entry(key);
    if (entry.running) throw new ConflictException(`${entry.job.name} is already running.`);
    return {id: String(await this.start(entry, 'manual', adminId))};
  }

  private entry(key: string): Entry {
    const entry = this.entries.get(key);
    if (!entry) throw new NotFoundException('Job not found');
    return entry;
  }

  private async start(entry: Entry, trigger: JobTrigger, startedBy?: string): Promise<number> {
    entry.running = true;
    try {
      const [row] = await this.db.insert(jobRuns).values({job: entry.job.key, trigger, status: 'running', startedBy}).returning({id: jobRuns.id});
      this.changed(entry.job.key);
      void this.execute(entry, row!.id);
      return row!.id;
    } catch (e) {
      entry.running = false;
      throw e;
    }
  }

  private async execute(entry: Entry, id: number) {
    const {key, run} = entry.job;
    const ctx = new JobContext(new Logger(`Job:${key}`));
    let error: string | null = null;
    try {
      await run(ctx);
    } catch (e) {
      error = errorMessage(e);
      this.log.warn(`${key} failed: ${error}`);
    }
    try {
      await this.db
        .update(jobRuns)
        .set({
          status: error !== null ? 'failed' : ctx.failures ? 'partial' : 'succeeded',
          finishedAt: new Date(),
          summary: ctx.summary,
          events: ctx.events,
          error,
        })
        .where(eq(jobRuns.id, id));
    } catch (e) {
      this.log.warn(`${key} run ${id} was not recorded: ${errorMessage(e)}`);
    } finally {
      entry.running = false;
      this.changed(key);
    }
  }

  private changed(job: string) {
    void this.db
      .select({id: users.id})
      .from(users)
      .where(eq(users.isAdmin, true))
      .then(admins =>
        this.realtime.notify(
          admins.map(a => a.id),
          {type: 'jobs', job},
        ),
      )
      .catch(e => this.log.warn(`jobs ping failed: ${errorMessage(e)}`));
  }

  private async cleanUp(ctx: JobContext) {
    const now = Date.now();
    const old = await this.db
      .delete(jobRuns)
      .where(
        and(
          sql`${jobRuns.status} <> 'running'`,
          sql`${jobRuns.startedAt} < case when ${jobRuns.status} = 'succeeded' then ${new Date(now - KEEP_MS).toISOString()}::timestamptz else ${new Date(now - KEEP_FAILED_MS).toISOString()}::timestamptz end`,
        ),
      )
      .returning({id: jobRuns.id});
    ctx.count('runs deleted', old.length);
  }
}
