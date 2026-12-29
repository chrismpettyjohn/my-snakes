import {DB, type Db} from '../db/db.module';
import {StatusService} from './status.service';
import {and, eq, inArray, isNull, lt} from 'drizzle-orm';
import {homeMembers, homes, snakeAlerts} from '../db/schema';
import {errorMessage, NotificationService} from '@ex-operato/api-kit';
import {Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown} from '@nestjs/common';

const SWEEP_MS = 60_000;
const CLEAR_MS = 30 * 60_000;

type SnakeAlerts = Awaited<ReturnType<StatusService['withAlerts']>>[number];

@Injectable()
export class AlertService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Alerts');
  private timer?: Timer;
  private running = false;

  constructor(
    @Inject(DB) private db: Db,
    private status: StatusService,
    private notifications: NotificationService,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.sweep(), SWEEP_MS);
    void this.sweep();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  async sweep(now = new Date()) {
    if (this.running) return;
    this.running = true;
    try {
      for (const {id} of await this.db.select({id: homes.id}).from(homes)) {
        await this.checkHome(id, now).catch(e => this.log.warn(`alerts for home ${id} failed: ${errorMessage(e)}`));
      }
      await this.db.delete(snakeAlerts).where(lt(snakeAlerts.seenAt, new Date(now.getTime() - CLEAR_MS)));
    } catch (e) {
      this.log.warn(`sweep: ${errorMessage(e)}`);
    } finally {
      this.running = false;
    }
  }

  private async checkHome(homeId: string, now: Date) {
    const due: {id: string; name: string; texts: string[]}[] = [];
    for (const s of await this.status.withAlerts(homeId)) {
      const texts = await this.claimDue(s, now);
      if (texts.length) due.push({id: s.status.id, name: s.status.name, texts});
    }
    if (!due.length) return;
    const one = due.length === 1;
    const members = await this.db.select({userId: homeMembers.userId}).from(homeMembers).where(eq(homeMembers.homeId, homeId));
    for (const {userId} of members) {
      await this.notifications
        .notify(userId, {
          title: one ? `${due[0]!.name} needs attention` : `${due.length} snakes need attention`,
          body: due.map(d => (one ? d.texts.join('\n') : `${d.name}: ${d.texts.join('; ')}`)).join('\n'),
          url: `/activity?home=${homeId}&snakes=${due.map(d => d.id).join(',')}&view=full`,
        })
        .catch(e => this.log.warn(`alert for ${userId} failed: ${errorMessage(e)}`));
    }
  }

  private async claimDue({status, alerts}: SnakeAlerts, now: Date): Promise<string[]> {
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
    return due.filter(a => claimed.some(c => c.key === a.key)).map(a => a.text);
  }
}
