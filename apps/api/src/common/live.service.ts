import {eq, inArray} from 'drizzle-orm';
import {DB, type Db} from '../db/db.module';
import {Inject, Injectable, Logger} from '@nestjs/common';
import {errorMessage, RealtimeService} from '@ex-operato/api-kit';
import {devices, homeMembers, snakes, snakeSensors} from '../db/schema';

@Injectable()
export class LiveService {
  private readonly log = new Logger('Live');

  constructor(
    @Inject(DB) private db: Db,
    private realtime: RealtimeService,
  ) {}

  readingsArrived(deviceId: string) {
    void this.notifyDevice(deviceId).catch(e => this.log.warn(`readings ping failed: ${errorMessage(e)}`));
  }

  homeChanged(homeId: string) {
    void this.notifyHomes([homeId], true).catch(e => this.log.warn(`home ping failed: ${errorMessage(e)}`));
  }

  async membersChanged(homeId: string, alsoUserId?: string) {
    const members = await this.db.select({userId: homeMembers.userId}).from(homeMembers).where(eq(homeMembers.homeId, homeId));
    for (const userId of new Set([...members.map(m => m.userId), ...(alsoUserId ? [alsoUserId] : [])])) this.realtime.notify(userId, {type: 'homes'});
  }

  devicesChanged(userId: string) {
    this.realtime.notify(userId, {type: 'devices'});
  }

  private async notifyDevice(deviceId: string) {
    const [device] = await this.db.select({ownerId: devices.ownerId}).from(devices).where(eq(devices.id, deviceId));
    if (device) this.devicesChanged(device.ownerId);
    const homes = await this.db
      .selectDistinct({homeId: snakes.homeId})
      .from(snakeSensors)
      .innerJoin(snakes, eq(snakes.id, snakeSensors.snakeId))
      .where(eq(snakeSensors.deviceId, deviceId));
    await this.notifyHomes(homes.map(h => h.homeId));
  }

  private async notifyHomes(homeIds: string[], edited = false) {
    if (!homeIds.length) return;
    const members = await this.db
      .select({userId: homeMembers.userId, homeId: homeMembers.homeId})
      .from(homeMembers)
      .where(inArray(homeMembers.homeId, homeIds));
    for (const m of members) this.realtime.notify(m.userId, {type: 'status', homeId: m.homeId, edited});
  }
}
