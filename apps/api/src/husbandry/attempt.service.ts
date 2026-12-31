import {alias} from 'drizzle-orm/pg-core';
import {DB, type Db} from '../db/db.module';
import {homeMembers, snakeLogs, snakes} from '../db/schema';
import {JobService, type JobContext} from '../job/job.service';
import {and, eq, gt, gte, inArray, notExists, or} from 'drizzle-orm';
import {Inject, Injectable, type OnModuleInit} from '@nestjs/common';
import {errorMessage, NotificationService} from '@ex-operato/api-kit';

const HOUR_MS = 60 * 60_000;
const REMIND_EVERY_MS = 8 * HOUR_MS;
const SWEEP_MS = 5 * 60_000;

type OpenAttempt = {id: string; userId: string; snakeId: string; homeId: string; name: string; at: Date};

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
    for (const a of open) {
      if ((a.remindedAt ?? a.at).getTime() + REMIND_EVERY_MS > now.getTime()) continue;
      await this.remind(a, now, ctx).catch(e => ctx.fail(`Reminder failed: ${errorMessage(e)}`, {userId: a.userId}));
    }
  }

  private async remind(a: OpenAttempt, now: Date, ctx: JobContext) {
    const claimed = await this.db
      .update(snakeLogs)
      .set({remindedAt: now})
      .where(and(eq(snakeLogs.id, a.id), eq(snakeLogs.type, 'offered')))
      .returning({id: snakeLogs.id});
    if (!claimed.length) return;
    const title = `Did ${a.name} eat?`;
    const hours = Math.floor((now.getTime() - a.at.getTime()) / HOUR_MS);
    await this.notifications.notify(a.userId, {
      title,
      body: `It's been ${hours} hours since you fed them.`,
      url: `/activity?home=${a.homeId}&snakes=${a.snakeId}`,
    });
    ctx.count('reminders sent');
    ctx.info(`Reminded: ${title}`, {userId: a.userId});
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
