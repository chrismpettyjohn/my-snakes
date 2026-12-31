import {needsCare} from '@snake/shared';
import {DB, type Db} from '../db/db.module';
import {StatusService} from './status.service';
import {homeMembers, homes} from '../db/schema';
import {JobService, type JobContext} from '../job/job.service';
import {Inject, Injectable, type OnModuleInit} from '@nestjs/common';
import {errorMessage, NotificationService} from '@ex-operato/api-kit';

const TIME_ZONE = 'America/New_York';
const HOUR = 14;

const notice = (snakes: number) => ({
  title: `Check on ${snakes} ${snakes === 1 ? 'snake' : 'snakes'}`,
  body: `Your ${snakes === 1 ? 'snake' : 'snakes'} could use some attention`,
  url: '/dashboard/all/activity',
});

@Injectable()
export class CareService implements OnModuleInit {
  constructor(
    @Inject(DB) private db: Db,
    private status: StatusService,
    private notifications: NotificationService,
    private jobs: JobService,
  ) {}

  onModuleInit() {
    this.jobs.register({
      key: 'daily-care',
      name: 'Daily Care',
      description: 'Sends each person one notification when any of their snakes is due for food, a poop, water or a soil check.',
      dailyAt: {hour: HOUR, timeZone: TIME_ZONE},
      run: ctx => this.sweep(ctx),
    });
  }

  private async sweep(ctx: JobContext) {
    const now = new Date();
    const due = new Map<string, number>();
    for (const {id} of await this.db.select({id: homes.id}).from(homes).orderBy(homes.createdAt)) {
      ctx.count('collections checked');
      try {
        due.set(id, await this.dueIn(id, now));
      } catch (e) {
        ctx.fail(`Care check failed: ${errorMessage(e)}`, {homeId: id});
      }
    }

    const byUser = new Map<string, number>();
    for (const {userId, homeId} of await this.db.select().from(homeMembers)) {
      byUser.set(userId, (byUser.get(userId) ?? 0) + (due.get(homeId) ?? 0));
    }
    for (const [userId, snakes] of byUser) {
      if (!snakes) continue;
      const message = notice(snakes);
      try {
        await this.notifications.notify(userId, message);
        ctx.count('notifications sent');
        ctx.info(`Notified: ${message.title}`, {userId});
      } catch (e) {
        ctx.fail(`Notification failed: ${errorMessage(e)}`, {userId});
      }
    }
  }

  private async dueIn(homeId: string, now: Date): Promise<number> {
    const snakes = await this.status.forHome(homeId);
    return snakes.filter(s => needsCare(s, now, TIME_ZONE)).length;
  }
}
