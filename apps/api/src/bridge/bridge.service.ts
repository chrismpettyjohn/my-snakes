import {randomUUID} from 'node:crypto';
import {DB, type Db} from '../db/db.module';
import {LiveService} from '../common/live.service';
import {herpstatActivity} from './herpstat-activity';
import {bridgeLogs, devices, webhooks} from '../db/schema';
import {toWebhook, WebhookService} from '../webhook/webhook.service';
import {and, desc, eq, inArray, isNull, lt, sql, type SQL} from 'drizzle-orm';
import {BridgeBrokerService, BridgeService as KitBridgeService, errorMessage, NotificationService, RealtimeService} from '@ex-operato/api-kit';
import {
  BadRequestException,
  BadGatewayException,
  GatewayTimeoutException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  BRIDGE_HERPSTATS,
  BRIDGE_LOG_PATTERNS,
  BRIDGE_POLL,
  BRIDGE_SCAN,
  bridgeLogKinds,
  type BridgeFailedInput,
  type BridgeLogKind,
  type BridgeLogPage,
  type BridgeLogQuery,
  type BridgeLogsInput,
  type BridgePollInput,
  type BridgePolledInput,
  type BridgeScannedInput,
  type BridgeHerpstatsInput,
  type BridgeHerpstatsResult,
  type BridgeStatusInput,
  type BridgeSyncInput,
  type BridgeSyncResult,
  type RawStatusUpload,
} from '@snake/shared';

type Herpstat = Pick<BridgeSyncInput['herpstats'][number], 'firmware' | 'host' | 'mac' | 'nickname' | 'outputs'>;
type DeviceRow = typeof devices.$inferSelect;

const LOG_PAGE = 500;
const LOG_KEEP_MS = 30 * 24 * 60 * 60_000;
const SYNC_TIMEOUT_MS = 1_500;

const logKind = sql<BridgeLogKind>`case ${sql.join(
  BRIDGE_LOG_PATTERNS.map(p => sql`when ${bridgeLogs.message} ~* ${p.pattern} then ${p.kind}`),
  sql` `,
)} else 'other' end`;

const toLogPage = (rows: {id: number; at: Date; kind: BridgeLogKind; message: string}[]): BridgeLogPage => {
  const items = rows.slice(0, LOG_PAGE);
  return {
    items: items.map(r => ({id: String(r.id), at: r.at.toISOString(), kind: r.kind, message: r.message})),
    before: rows.length > LOG_PAGE ? String(items.at(-1)!.id) : null,
  };
};

const toHerpstat = (d: DeviceRow) => ({mac: d.externalId!, name: d.name, paused: !!d.syncPausedAt, host: d.host});

@Injectable()
export class BridgeService {
  private readonly log = new Logger('Bridge');
  private readonly polls = new Map<string, (r: {error?: string; body?: string}) => void>();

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
    await this.db.delete(bridgeLogs).where(and(eq(bridgeLogs.bridgeId, bridgeId), lt(bridgeLogs.at, new Date(Date.now() - LOG_KEEP_MS))));
    this.realtime.notify(userId, {type: 'bridge-logs', bridgeId});
  }

  async logs(userId: string, bridgeId: string, query: BridgeLogQuery): Promise<BridgeLogPage> {
    await this.requireBridge(userId, bridgeId);
    return this.logPage(eq(bridgeLogs.bridgeId, bridgeId), query);
  }

  async deviceLogs(userId: string, d: DeviceRow, query: BridgeLogQuery): Promise<BridgeLogPage> {
    if (d.kind !== 'herpstat' || !d.externalId) throw new BadRequestException('Only bridged Herpstats have activity logs');
    const ids = (await this.bridges.list(userId)).map(b => b.id);
    if (!ids.length) return {items: [], before: null};
    const rows = await this.db
      .select({id: bridgeLogs.id, at: bridgeLogs.at, message: bridgeLogs.message})
      .from(bridgeLogs)
      .where(and(inArray(bridgeLogs.bridgeId, ids), sql`strpos(upper(${bridgeLogs.message}), ${d.externalId.toUpperCase()}) > 0`))
      .orderBy(bridgeLogs.id);
    const cursor = query.before ? Number(query.before) : Infinity;
    const kinds = bridgeLogKinds(query.kinds);
    const changes = herpstatActivity(rows)
      .filter(l => l.id < cursor && (!kinds.length || kinds.includes(l.kind)))
      .reverse();
    return toLogPage(changes.slice(0, LOG_PAGE + 1));
  }

  private async requireBridge(userId: string, bridgeId: string) {
    if (!(await this.bridges.list(userId)).some(b => b.id === bridgeId)) throw new NotFoundException();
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
    return toLogPage(rows);
  }

  async herpstats(userId: string, input: BridgeHerpstatsInput): Promise<BridgeHerpstatsResult> {
    for (const h of input.herpstats) await this.deviceFor(userId, h);
    this.live.devicesChanged(userId);
    return this.herpstatList(userId);
  }

  async scan(userId: string, bridgeId: string) {
    await this.requireBridge(userId, bridgeId);
    if (!(await this.broker.send(bridgeId, BRIDGE_SCAN, {}))) throw new ServiceUnavailableException('The bridge is offline');
  }

  async scanned(userId: string, hostname: string | null | undefined, input: BridgeScannedInput) {
    this.live.devicesChanged(userId);
    if (input.known) return;
    await this.notifications.notify(userId, {
      title: 'No Herpstats found',
      body: `${hostname ?? 'Your bridge'} scanned the network and found no Herpstats. Turn on /RAWSTATUS (ADMIN → Show Advanced Status Integration Options → Enable /RAWSTATUS Page), then run Scan for Herpstats from the bridge menu in Settings.`,
      url: '/settings',
    });
  }

  async status(userId: string, input: BridgeStatusInput) {
    const d = (await this.byMac(userId, input.mac)) ?? (await this.deviceFor(userId, {mac: input.mac}));
    if (d.syncPausedAt) return;
    await this.webhook.receiveForDevice(d, input.body);
  }

  async failed(userId: string, input: BridgeFailedInput) {
    const d = (await this.byMac(userId, input.mac)) ?? (await this.deviceFor(userId, {mac: input.mac}));
    const lastError = input.disabled
      ? 'Sync paused: /RAWSTATUS is turned off on the unit'
      : `Sync paused after ${input.attempts} failed reads: ${input.error}`;
    const [paused] = await this.db
      .update(devices)
      .set({syncPausedAt: new Date(), lastError})
      .where(and(eq(devices.id, d.id), isNull(devices.syncPausedAt)))
      .returning();
    if (!paused) return;
    this.live.devicesChanged(userId);
    await this.notifications.notify(userId, {
      title: `${d.name} sync paused`,
      body: input.disabled
        ? `${d.name} has /RAWSTATUS turned off, so the bridge stopped polling it. On the unit, open ADMIN → Show Advanced Status Integration Options → Enable /RAWSTATUS Page, then resume syncing in Settings.`
        : `The bridge couldn't read ${d.name} after ${input.attempts} tries (${input.error}), so it stopped polling it. Check the unit, then resume syncing in Settings.`,
      url: '/settings',
    });
  }

  async resume(d: DeviceRow) {
    if (d.kind !== 'herpstat') throw new BadRequestException('Only Herpstats sync through a bridge');
    await this.db.update(devices).set({syncPausedAt: null, lastError: null}).where(eq(devices.id, d.id));
    this.live.devicesChanged(d.ownerId);
    await this.pushHerpstats(d.ownerId);
  }

  async setHost(d: DeviceRow, host: string) {
    if (d.kind !== 'herpstat' || !d.externalId) throw new BadRequestException('Only bridged Herpstats have an address');
    await this.db.update(devices).set({host, syncPausedAt: null, lastError: null}).where(eq(devices.id, d.id));
    this.live.devicesChanged(d.ownerId);
    await this.pushHerpstats(d.ownerId);
  }

  async syncNow(d: DeviceRow): Promise<RawStatusUpload> {
    if (d.kind !== 'herpstat' || !d.externalId) throw new BadRequestException('Only bridged Herpstats sync through a bridge');
    if (d.syncPausedAt) throw new BadRequestException(`${d.name} is paused. Resume syncing first`);
    const payload: BridgePollInput = {mac: d.externalId, requestId: randomUUID()};
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reply = new Promise<{error?: string; body?: string} | undefined>(resolve => {
      this.polls.set(payload.requestId, resolve);
      timer = setTimeout(() => resolve(undefined), SYNC_TIMEOUT_MS);
    });
    try {
      const sent = await Promise.all((await this.bridges.list(d.ownerId)).map(b => this.broker.send(b.id, BRIDGE_POLL, payload)));
      if (!sent.some(Boolean)) throw new ServiceUnavailableException('No bridge is online');
      const r = await reply;
      if (!r) throw new GatewayTimeoutException(`No bridge answered for ${d.name}. Run Scan for Herpstats if it moved`);
      if (r.error || !r.body) throw new BadGatewayException(`Couldn't read ${d.name}: ${r.error ?? 'no response'}`);
      return {body: r.body, receivedAt: new Date().toISOString()};
    } finally {
      clearTimeout(timer);
      this.polls.delete(payload.requestId);
    }
  }

  async polled(userId: string, input: BridgePolledInput) {
    const done = this.polls.get(input.requestId);
    let error = input.error ?? (input.body ? undefined : 'no response');
    if (input.body) await this.status(userId, {mac: input.mac, body: input.body}).catch(e => (error = errorMessage(e)));
    done?.({error, body: error ? undefined : input.body});
  }

  private async herpstatList(userId: string): Promise<BridgeHerpstatsResult> {
    const rows = await this.db
      .select()
      .from(devices)
      .where(and(eq(devices.ownerId, userId), eq(devices.kind, 'herpstat')));
    return {herpstats: rows.filter(d => d.externalId).map(toHerpstat)};
  }

  private async pushHerpstats(userId: string) {
    const payload = await this.herpstatList(userId);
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
    const host = h.host?.trim() || null;
    const firmware = h.firmware?.trim() || null;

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
      .values({ownerId, kind: 'herpstat', name, externalId: h.mac, model, host, firmware})
      .onConflictDoUpdate({
        target: [devices.ownerId, devices.kind, devices.externalId],
        set: {...(nickname ? {name} : {}), ...(model ? {model} : {}), ...(host ? {host} : {}), ...(firmware ? {firmware} : {}), externalId: h.mac},
      })
      .returning();
    return d!;
  }
}
