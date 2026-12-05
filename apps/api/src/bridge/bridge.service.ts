import {and, eq, isNull} from 'drizzle-orm';
import {DB, type Db} from '../db/db.module';
import {devices, webhooks} from '../db/schema';
import {Inject, Injectable} from '@nestjs/common';
import {LiveService} from '../common/live.service';
import {toWebhook, WebhookService} from '../webhook/webhook.service';
import type {BridgeHerpstatsInput, BridgeHerpstatsResult, BridgeStatusInput, BridgeSyncInput, BridgeSyncResult} from '@snake/shared';

type Herpstat = Pick<BridgeSyncInput['herpstats'][number], 'mac' | 'nickname' | 'outputs'>;

@Injectable()
export class BridgeService {
  constructor(
    @Inject(DB) private db: Db,
    private webhook: WebhookService,
    private live: LiveService,
  ) {}

  async herpstats(userId: string, input: BridgeHerpstatsInput): Promise<BridgeHerpstatsResult> {
    const out: BridgeHerpstatsResult['herpstats'] = [];
    for (const h of input.herpstats) {
      const d = await this.deviceFor(userId, h);
      out.push({mac: h.mac, name: d.name});
    }
    this.live.devicesChanged(userId);
    return {herpstats: out};
  }

  async status(userId: string, input: BridgeStatusInput) {
    const [d] = await this.db
      .select()
      .from(devices)
      .where(and(eq(devices.ownerId, userId), eq(devices.kind, 'herpstat'), eq(devices.externalId, input.mac)));
    await this.webhook.receiveForDevice(d ?? (await this.deviceFor(userId, {mac: input.mac})), input.body);
  }

  async sync(userId: string, input: BridgeSyncInput): Promise<BridgeSyncResult> {
    const out: BridgeSyncResult['herpstats'] = [];
    for (const h of input.herpstats) {
      const d = await this.deviceFor(userId, h);
      const [w] = await this.db.select().from(webhooks).where(eq(webhooks.deviceId, d.id)).orderBy(webhooks.createdAt).limit(1);
      out.push({mac: h.mac, deviceId: d.id, name: d.name, webhook: w ? toWebhook(w) : await this.webhook.create(d)});
    }
    return {herpstats: out};
  }

  private async deviceFor(ownerId: string, h: Herpstat) {
    const mine = and(eq(devices.ownerId, ownerId), eq(devices.kind, 'herpstat'));
    const nickname = h.nickname?.trim();
    const name = nickname || `Herpstat ${h.mac.slice(-5)}`;
    const model = h.outputs ? `Herpstat ${h.outputs}` : null;

    const [known] = await this.db
      .select({id: devices.id})
      .from(devices)
      .where(and(mine, eq(devices.externalId, h.mac)));
    if (!known && nickname) {
      const [named] = await this.db
        .select({id: devices.id})
        .from(devices)
        .where(and(mine, isNull(devices.externalId), eq(devices.name, nickname)))
        .orderBy(devices.createdAt)
        .limit(1);
      if (named) await this.db.update(devices).set({externalId: h.mac}).where(eq(devices.id, named.id));
    }

    const [d] = await this.db
      .insert(devices)
      .values({ownerId, kind: 'herpstat', name, externalId: h.mac, model})
      .onConflictDoUpdate({target: [devices.ownerId, devices.kind, devices.externalId], set: model ? {name, model} : {name}})
      .returning();
    return d!;
  }
}
