import {alertTitle} from './alert.text';
import {DB, type Db} from '../db/db.module';
import {StatusService} from './status.service';
import {and, eq, inArray, isNull, lt} from 'drizzle-orm';
import {homeMembers, homes, snakeAlerts} from '../db/schema';
import {JobService, type JobContext} from '../job/job.service';
import {Inject, Injectable, type OnModuleInit} from '@nestjs/common';
import {errorMessage, NotificationService} from '@ex-operato/api-kit';

const SWEEP_MS = 60_000;
const CLEAR_MS = 30 * 60_000;

type SnakeAlerts = Awaited<ReturnType<StatusService['withAlerts']>>[number];

@Injectable()
export class AlertService implements OnModuleInit {
  constructor(
    @Inject(DB) private db: Db,
    private status: StatusService,
    private notifications: NotificationService,
    private jobs: JobService,
  ) {}

  onModuleInit() {
    this.jobs.register({
      key: 'snake-alerts',
      name: 'Snake Alerts',
      description: 'Checks every snake’s readings and notifies collection members when a warm or cold side is out of range or stops reporting.',
      everyMs: SWEEP_MS,
      run: ctx => this.sweep(ctx),
    });
  }

  private async sweep(ctx: JobContext) {
    const now = new Date();
    for (const {id} of await this.db.select({id: homes.id}).from(homes)) {
      ctx.count('collections checked');
      await this.checkHome(id, now, ctx).catch(e => ctx.fail(`Alert check failed: ${errorMessage(e)}`, {homeId: id}));
    }
    await this.db.delete(snakeAlerts).where(lt(snakeAlerts.seenAt, new Date(now.getTime() - CLEAR_MS)));
  }

  private async checkHome(homeId: string, now: Date, ctx: JobContext) {
    const members = await this.db.select({userId: homeMembers.userId}).from(homeMembers).where(eq(homeMembers.homeId, homeId));
    for (const s of await this.status.withAlerts(homeId)) {
      const {id, name} = s.status;
      const url = `/activity?home=${homeId}&snakes=${id}&view=overview`;
      for (const a of await this.claimDue(s, now)) {
        const title = alertTitle(name, a.feeling);
        for (const {userId} of members) {
          await this.notifications
            .notify(userId, {title, body: a.text, url})
            .then(() => {
              ctx.count('notifications sent');
              ctx.info(`Notified: ${title}`, {userId, homeId});
            })
            .catch(e => ctx.fail(`Notification failed: ${errorMessage(e)}`, {userId, homeId}));
        }
      }
    }
  }

  private async claimDue({status, alerts}: SnakeAlerts, now: Date): Promise<SnakeAlerts['alerts']> {
    const active = alerts.filter(a => a.holdMs != null);
    if (!active.length) return [];
    const rows = await this.db
      .insert(snakeAlerts)
      .values(active.map(a => ({snakeId: status.id, key: a.key, since: now, seenAt: now})))
      .onConflictDoUpdate({target: [snakeAlerts.snakeId, snakeAlerts.key], set: {seenAt: now}})
      .returning();
    const due = active.filter(a => {
      const row = rows.find(r => r.key === a.key);
      return row && !row.notifiedAt && now.getTime() - row.since.getTime() >= a.holdMs!;
    });
    if (!due.length) return [];
    const claimed = await this.db
      .update(snakeAlerts)
      .set({notifiedAt: now})
      .where(
        and(
          eq(snakeAlerts.snakeId, status.id),
          isNull(snakeAlerts.notifiedAt),
          inArray(
            snakeAlerts.key,
            due.map(a => a.key),
          ),
        ),
      )
      .returning({key: snakeAlerts.key});
    return due.filter(a => claimed.some(c => c.key === a.key));
  }
}
