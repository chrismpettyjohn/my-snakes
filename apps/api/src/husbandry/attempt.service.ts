import {alias} from 'drizzle-orm/pg-core';
import {DB, type Db} from '../db/db.module';
import {homeMembers, snakeLogs, snakes} from '../db/schema';
import {JobService, type JobContext} from '../job/job.service';
import {and, eq, gt, gte, inArray, notExists, or} from 'drizzle-orm';
import {Inject, Injectable, type OnModuleInit} from '@nestjs/common';
import {errorMessage, NotificationService} from '@ex-operato/api-kit';

const HOUR_MS = 60 * 60_000;
const REMIND_EVERY_MS = 8 * HOUR_MS;
const GROUP_WINDOW_MS = HOUR_MS;
const SWEEP_MS = 5 * 60_000;

type OpenAttempt = {id: string; snakeId: string; homeId: string; name: string};

@Injectable()
export class AttemptService implements OnModuleInit {
  constructor(
    @Inject(DB) private db: Db,
    private notifications: NotificationService,
    private jobs: JobService,
  ) {}

  onModuleInit() {
    this.jobs.register({
      key: 'feeding-reminders',
      name: 'Feeding Reminders',
      description: 'Asks whether a snake ate when an offered feeding has no result after 8 hours.',
      everyMs: SWEEP_MS,
      run: ctx => this.sweep(ctx),
    });
  }

  async openFor(snakeId: string) {
    const [row] = await this.db
      .select({id: snakeLogs.id, at: snakeLogs.at, notes: snakeLogs.notes})
      .from(snakeLogs)
      .where(and(eq(snakeLogs.snakeId, snakeId), this.isOpen()))
      .limit(1);
    return row;
  }

  private async sweep(ctx: JobContext) {
    const now = new Date();
    const open = await this.db
      .select({
        id: snakeLogs.id,
        userId: homeMembers.userId,
        snakeId: snakes.id,
        homeId: snakes.homeId,
        name: snakes.name,
        at: snakeLogs.at,
        remindedAt: snakeLogs.remindedAt,
      })
      .from(snakeLogs)
      .innerJoin(snakes, eq(snakes.id, snakeLogs.snakeId))
      .innerJoin(homeMembers, and(eq(homeMembers.homeId, snakes.homeId), eq(homeMembers.userId, snakeLogs.userId)))
      .where(this.isOpen())
      .orderBy(snakes.position, snakes.name);
    ctx.count('open feedings', open.length);
    for (const userId of new Set(open.map(a => a.userId))) {
      const attempts = open.filter(a => a.userId === userId);
      const dueWithin = (ms: number) => attempts.filter(a => (a.remindedAt ?? a.at).getTime() + REMIND_EVERY_MS <= now.getTime() + ms);
      if (!dueWithin(0).length) continue;
      await this.remind(userId, dueWithin(GROUP_WINDOW_MS), now, ctx).catch(e => ctx.fail(`Reminder failed: ${errorMessage(e)}`, {userId}));
    }
  }

  private async remind(userId: string, attempts: OpenAttempt[], now: Date, ctx: JobContext) {
    const ids = attempts.map(a => a.id);
    const claimed = await this.db
      .update(snakeLogs)
      .set({remindedAt: now})
      .where(and(inArray(snakeLogs.id, ids), eq(snakeLogs.type, 'offered')))
      .returning({id: snakeLogs.id});
    const pending = attempts.filter(a => claimed.some(c => c.id === a.id));
    if (!pending.length) return;
    const names = pending.map(a => a.name);
    const one = names.length === 1;
    const who = one ? names[0]! : `${names.length} snakes`;
    const whom = one ? who : `${who}: ${names.join(', ')}`;
    await this.notifications.notify(userId, {
      title: `Did ${who} eat?`,
      body: `You offered food to ${whom}. Did they eat or refuse?`,
      url: activityUrl(pending),
    });
    ctx.count('reminders sent');
    ctx.info(`Reminded: Did ${who} eat?`, {userId});
  }

  private isOpen() {
    const later = alias(snakeLogs, 'later');
    return and(
      eq(snakeLogs.type, 'offered'),
      notExists(
        this.db
          .select({id: later.id})
          .from(later)
          .where(
            and(
              eq(later.snakeId, snakeLogs.snakeId),
              or(
                and(inArray(later.type, ['ate', 'refused']), gte(later.at, snakeLogs.at)),
                and(eq(later.type, 'offered'), or(gt(later.at, snakeLogs.at), and(eq(later.at, snakeLogs.at), gt(later.id, snakeLogs.id)))),
              ),
            ),
          ),
      ),
    );
  }
}

function activityUrl(attempts: OpenAttempt[]) {
  const homes = [...new Set(attempts.map(a => a.homeId))];
  return `/activity?home=${homes.length === 1 ? homes[0] : 'all'}&snakes=${attempts.map(a => a.snakeId).join(',')}`;
}
