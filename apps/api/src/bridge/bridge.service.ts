import {DB, type Db} from '../db/db.module';
import {LiveService} from '../common/live.service';
import {bridgeLogs, devices, webhooks} from '../db/schema';
import {toWebhook, WebhookService} from '../webhook/webhook.service';
import {and, desc, eq, inArray, isNull, lt, sql, type SQL} from 'drizzle-orm';
import {BadRequestException, Inject, Injectable, Logger, NotFoundException} from '@nestjs/common';
import {BridgeBrokerService, BridgeService as KitBridgeService, errorMessage, NotificationService, RealtimeService} from '@ex-operato/api-kit';
import {
  BRIDGE_HERPSTATS,
  BRIDGE_LOG_PATTERNS,
  bridgeLogKinds,
  type BridgeFailedInput,
  type BridgeLogKind,
  type BridgeLogPage,
  type BridgeLogQuery,
  type BridgeLogsInput,
  type BridgeHerpstatsInput,
  type BridgeHerpstatsResult,
  type BridgeStatusInput,
  type BridgeSyncInput,
  type BridgeSyncResult,
} from '@snake/shared';

type Herpstat = Pick<BridgeSyncInput['herpstats'][number], 'mac' | 'nickname' | 'outputs'>;
type DeviceRow = typeof devices.$inferSelect;

const LOG_PAGE = 500;

const logKind = sql<BridgeLogKind>`case ${sql.join(
  BRIDGE_LOG_PATTERNS.map(p => sql`when ${bridgeLogs.message} ~* ${p.pattern} then ${p.kind}`),
  sql` `,
)} else 'other' end`;

const toHerpstat = (d: DeviceRow) => ({mac: d.externalId!, name: d.name, paused: !!d.syncPausedAt});

@Injectable()
export class BridgeService {
  private readonly log = new Logger('Bridge');

  constructor(
    @Inject(DB) private db: Db,
    private webhook: WebhookService,
    private live: LiveService,
    private broker: BridgeBrokerService,
    private bridges: KitBridgeService,
    private notifications: NotificationService,
    private realtime: RealtimeService,
  ) {}

  async appendLogs(bridgeId: string, userId: string, input: BridgeLogsInput) {
    await this.db.insert(bridgeLogs).values(input.lines.map(l => ({bridgeId, at: new Date(l.at), message: l.message})));
    this.realtime.notify(userId, {type: 'bridge-logs', bridgeId});
  }

  async logs(userId: string, bridgeId: string, query: BridgeLogQuery): Promise<BridgeLogPage> {
    if (!(await this.bridges.list(userId)).some(b => b.id === bridgeId)) throw new NotFoundException();
    return this.logPage(eq(bridgeLogs.bridgeId, bridgeId), query);
  }

  async deviceLogs(userId: string, d: DeviceRow, query: BridgeLogQuery): Promise<BridgeLogPage> {
    if (d.kind !== 'herpstat' || !d.externalId) throw new BadRequestException('Only bridged Herpstats have activity logs');
    const ids = (await this.bridges.list(userId)).map(b => b.id);
    if (!ids.length) return {items: [], before: null};
    return this.logPage(and(inArray(bridgeLogs.bridgeId, ids), sql`strpos(upper(${bridgeLogs.message}), ${d.externalId.toUpperCase()}) > 0`), query);
  }

  private async logPage(scope: SQL | undefined, query: BridgeLogQuery): Promise<BridgeLogPage> {
    const cursor = query.before ? Number(query.before) : undefined;
    const kinds = bridgeLogKinds(query.kinds);
    const rows = await this.db
      .select({id: bridgeLogs.id, at: bridgeLogs.at, message: bridgeLogs.message, kind: logKind})
      .from(bridgeLogs)
      .where(and(scope, cursor ? lt(bridgeLogs.id, cursor) : undefined, kinds.length ? inArray(logKind, kinds) : undefined))
      .orderBy(desc(bridgeLogs.id))
      .limit(LOG_PAGE + 1);
    const items = rows.slice(0, LOG_PAGE);
    return {
      items: items.map(r => ({id: String(r.id), at: r.at.toISOString(), kind: r.kind, message: r.message})),
      before: rows.length > LOG_PAGE ? String(items.at(-1)!.id) : null,
    };
  }

  async herpstats(userId: string, input: BridgeHerpstatsInput): Promise<BridgeHerpstatsResult> {
    const out: BridgeHerpstatsResult['herpstats'] = [];
    for (const h of input.herpstats) {
      out.push(toHerpstat(await this.deviceFor(userId, h)));
    }
    this.live.devicesChanged(userId);
    return {herpstats: out};
  }

  async status(userId: string, input: BridgeStatusInput) {
    const d = (await this.byMac(userId, input.mac)) ?? (await this.deviceFor(userId, {mac: input.mac}));
    if (d.syncPausedAt) return;
    await this.webhook.receiveForDevice(d, input.body);
  }

  async failed(userId: string, input: BridgeFailedInput) {
    const d = (await this.byMac(userId, input.mac)) ?? (await this.deviceFor(userId, {mac: input.mac}));
    const [paused] = await this.db
      .update(devices)
      .set({syncPausedAt: new Date(), lastError: `Sync paused after ${input.attempts} failed reads: ${input.error}`})
      .where(and(eq(devices.id, d.id), isNull(devices.syncPausedAt)))
      .returning();
    if (!paused) return;
    this.live.devicesChanged(userId);
    await this.notifications.notify(userId, {
      title: `${d.name} sync paused`,
      body: `The bridge couldn't read ${d.name} after ${input.attempts} tries (${input.error}), so it stopped polling it. Check the unit, then resume syncing in Settings.`,
      url: '/settings',
    });
  }

  async resume(d: DeviceRow) {
    if (d.kind !== 'herpstat') throw new BadRequestException('Only Herpstats sync through a bridge');
    await this.db.update(devices).set({syncPausedAt: null, lastError: null}).where(eq(devices.id, d.id));
    this.live.devicesChanged(d.ownerId);
    await this.pushHerpstats(d.ownerId);
  }

  private async pushHerpstats(userId: string) {
    const rows = await this.db
      .select()
      .from(devices)
      .where(and(eq(devices.ownerId, userId), eq(devices.kind, 'herpstat')));
    const payload: BridgeHerpstatsResult = {herpstats: rows.filter(d => d.externalId).map(toHerpstat)};
    for (const b of await this.bridges.list(userId)) {
      await this.broker.send(b.id, BRIDGE_HERPSTATS, payload).catch(e => this.log.warn(`push to bridge ${b.id} failed: ${errorMessage(e)}`));
    }
  }

  private async byMac(userId: string, mac: string): Promise<DeviceRow | undefined> {
    const [d] = await this.db
      .select()
      .from(devices)
      .where(and(eq(devices.ownerId, userId), eq(devices.kind, 'herpstat'), eq(devices.externalId, mac)));
    return d;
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
