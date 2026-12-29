import {DB, type Db} from '../db/db.module';
import {and, eq, inArray} from 'drizzle-orm';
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

  async deviceEdited(device: Pick<typeof devices.$inferSelect, 'id' | 'ownerId'>, edit: () => Promise<void>) {
    const before = await this.homesLinkedTo(device.id);
    await edit();
    this.devicesChanged(device.ownerId);
    void this.homesLinkedTo(device.id)
      .then(after => this.notifyHomes([...new Set([...before, ...after])]))
      .catch(e => this.log.warn(`device ping failed: ${errorMessage(e)}`));
  }

  async membersChanged(homeId: string, alsoUserId?: string) {
    const members = await this.db.select({userId: homeMembers.userId}).from(homeMembers).where(eq(homeMembers.homeId, homeId));
    for (const userId of new Set([...members.map(m => m.userId), ...(alsoUserId ? [alsoUserId] : [])])) this.realtime.notify(userId, {type: 'homes'});
  }

  devicesChanged(ownerId: string) {
    void this.notifyDeviceViewers(ownerId).catch(e => this.log.warn(`devices ping failed: ${errorMessage(e)}`));
  }

  private async notifyDeviceViewers(ownerId: string) {
    const owned = this.db
      .select({id: homeMembers.homeId})
      .from(homeMembers)
      .where(and(eq(homeMembers.userId, ownerId), eq(homeMembers.role, 'owner')));
    const viewers = await this.db.selectDistinct({userId: homeMembers.userId}).from(homeMembers).where(inArray(homeMembers.homeId, owned));
    this.realtime.notify(new Set([ownerId, ...viewers.map(v => v.userId)]), {type: 'devices'});
  }

  private async notifyDevice(deviceId: string) {
    const [device] = await this.db.select({ownerId: devices.ownerId}).from(devices).where(eq(devices.id, deviceId));
    if (device) this.devicesChanged(device.ownerId);
    await this.notifyHomes(await this.homesLinkedTo(deviceId));
  }

  private async homesLinkedTo(deviceId: string) {
    const homes = await this.db
      .selectDistinct({homeId: snakes.homeId})
      .from(snakeSensors)
      .innerJoin(snakes, eq(snakes.id, snakeSensors.snakeId))
      .where(eq(snakeSensors.deviceId, deviceId));
    return homes.map(h => h.homeId);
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
