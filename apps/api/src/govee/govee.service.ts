import {DB, type Db} from '../db/db.module';
import {devices, users} from '../db/schema';
import {and, eq, isNotNull} from 'drizzle-orm';
import {LiveService} from '../common/live.service';
import {govee, type GoveeDevice} from './govee.client';
import {ReadingService} from '../reading/reading.service';
import {decryptSecret, encryptSecret} from '../common/crypto';
import {JobService, type JobContext} from '../job/job.service';
import {errorMessage, NotificationService} from '@ex-operato/api-kit';
import {Inject, Injectable, Logger, type OnModuleInit} from '@nestjs/common';
import {GOVEE_CHANNEL, type GoveeAccount, type GoveeImport, type ReadingInput} from '@snake/shared';

const POLL_MS = 5 * 60_000;
const REMOVED = 'Not in Govee account';
const OFFLINE = 'Offline';
const NO_PASSWORD = 'Set a password for your account first, then connect Govee.';
const UNREADABLE = 'Saved Govee API key can’t be read. Replace the API key.';
const NO_DATA = 'No temperature/humidity in response';
const SENSORS_FAILED = 'sensors failed to update';

type GoveeRow = typeof devices.$inferSelect;
type SensorProblem = {name: string; error: string};
type PollResult = {updated: number; error: string | null};
type Secrets = Pick<typeof users.$inferSelect, 'passwordHash'> & {keyEnc: string | null};

@Injectable()
export class GoveeService implements OnModuleInit {
  private log = new Logger('Govee');
  private inFlight = new Map<string, Promise<PollResult>>();
  private readonly rekeying = new Map<string, Promise<void>>();

  constructor(
    @Inject(DB) private db: Db,
    private reading: ReadingService,
    private live: LiveService,
    private jobs: JobService,
    private notifications: NotificationService,
  ) {}

  onModuleInit() {
    this.jobs.register({
      key: 'govee-sync',
      name: 'Govee Sync',
      description: 'Reads every connected Govee account and records its temperatures and humidity.',
      everyMs: POLL_MS,
      run: ctx => this.pollAll(ctx),
    });
  }

  async account(userId: string): Promise<GoveeAccount> {
    const [u] = await this.db.select().from(users).where(eq(users.id, userId));
    return {
      configured: !!u?.goveeApiKeyEnc,
      email: u?.goveeAccountEmail ?? null,
      lastSyncAt: u?.goveeLastSyncAt?.toISOString() ?? null,
      lastError: u?.goveeLastError ?? null,
    };
  }

  async setKey(userId: string, apiKey: string, email: string): Promise<GoveeImport> {
    const list = await govee.listDevices(apiKey);
    const {passwordHash} = await this.secrets(userId);
    if (!passwordHash) throw new Error(NO_PASSWORD);
    await this.updateUser(userId, {goveeApiKeyEnc: await encryptSecret(apiKey, passwordHash), goveeAccountEmail: email, goveeLastError: null});
    await this.pollUser(userId, {fresh: true});
    return {imported: list.filter(govee.isSensor).length};
  }

  async rekey<T>(userId: string, changePassword: () => Promise<T>): Promise<T> {
    const change = this.changeAndRekey(userId, changePassword);
    const settled = change.then(
      () => {},
      () => {},
    );
    this.rekeying.set(userId, settled);
    try {
      return await change;
    } finally {
      if (this.rekeying.get(userId) === settled) this.rekeying.delete(userId);
    }
  }

  private async changeAndRekey<T>(userId: string, changePassword: () => Promise<T>): Promise<T> {
    const before = await this.secrets(userId);
    const apiKey = await this.readKey(before);
    const result = await changePassword();
    if (!before.keyEnc || !apiKey) return result;
    try {
      const {passwordHash} = await this.secrets(userId);
      await this.db
        .update(users)
        .set({goveeApiKeyEnc: await encryptSecret(apiKey, passwordHash!)})
        .where(and(eq(users.id, userId), eq(users.goveeApiKeyEnc, before.keyEnc)));
    } catch (e) {
      this.log.error(`user ${userId}: re-encrypting the Govee key failed: ${errorMessage(e)}`);
    }
    return result;
  }

  async clearKey(userId: string) {
    await this.inFlight.get(userId);
    await this.updateUser(userId, {goveeApiKeyEnc: null, goveeAccountEmail: null, goveeLastError: null});
  }

  private async pollAll(ctx: JobContext) {
    const rows = await this.db.select({id: users.id}).from(users).where(isNotNull(users.goveeApiKeyEnc));
    for (const {id: userId} of rows) {
      ctx.count('accounts');
      try {
        const {updated, error} = await this.pollUser(userId);
        ctx.count('sensors updated', updated);
        if (error) ctx.fail(error, {userId});
      } catch (e) {
        ctx.fail(errorMessage(e), {userId});
      }
    }
  }

  async pollUser(userId: string, opts: {fresh?: boolean} = {}): Promise<PollResult> {
    const running = this.inFlight.get(userId);
    if (running) {
      if (!opts.fresh) return running;
      await running.catch(() => undefined);
      const next = this.inFlight.get(userId);
      if (next) return next;
    }
    const p = this.doPoll(userId).finally(() => {
      if (this.inFlight.get(userId) === p) this.inFlight.delete(userId);
    });
    this.inFlight.set(userId, p);
    return p;
  }

  private async doPoll(userId: string): Promise<PollResult> {
    await this.rekeying.get(userId);
    const owner = await this.secrets(userId);
    if (!owner.keyEnc) return {updated: 0, error: null};

    let apiKey: string | null;
    let inAccount: Set<string>;
    try {
      apiKey = await this.readKey(owner);
      if (!apiKey) return this.setUserError(userId, UNREADABLE);
      const list = (await govee.listDevices(apiKey)).filter(govee.isSensor);
      await this.syncDevices(userId, list);
      inAccount = new Set(list.map(d => d.device));
    } catch (e) {
      return this.setUserError(userId, errorMessage(e));
    }

    const devs = await this.db
      .select()
      .from(devices)
      .where(and(eq(devices.ownerId, userId), eq(devices.kind, 'govee')));
    const problems: SensorProblem[] = [];
    let updated = 0;
    let failed = 0;
    for (const d of devs) {
      if (!d.externalId || !d.model) continue;
      let problem: string | null;
      try {
        problem = inAccount.has(d.externalId) ? await this.pollSensor(apiKey, d) : REMOVED;
        if (!problem) updated++;
      } catch (e) {
        failed++;
        problem = errorMessage(e);
        this.log.warn(`user ${userId} device ${d.externalId}: ${problem}`);
      }
      if (!problem || problem === d.lastError) continue;
      await this.setDevice(d.id, {lastError: problem});
      this.live.devicesChanged(userId);
      if (!d.lastError) problems.push({name: d.name, error: problem});
    }

    const error = failed ? `${failed} of ${inAccount.size} ${SENSORS_FAILED}` : null;
    await this.updateUser(userId, {goveeLastSyncAt: new Date(), goveeLastError: error});
    this.live.devicesChanged(userId);
    if (problems.length) await this.notifySensors(userId, problems);
    return {updated, error};
  }

  private async pollSensor(apiKey: string, d: GoveeRow): Promise<string | null> {
    const s = await govee.sensorState(apiKey, {sku: d.model!, device: d.externalId!});
    if (s.online === false) return OFFLINE;
    const rows: ReadingInput[] = [];
    if (s.tempF !== undefined) rows.push({channel: GOVEE_CHANNEL, metric: 'temp_f', value: s.tempF});
    if (s.humidity !== undefined) rows.push({channel: GOVEE_CHANNEL, metric: 'humidity', value: s.humidity});
    if (!rows.length) return NO_DATA;
    const now = new Date();
    await this.reading.record(d.id, rows, now);
    await this.setDevice(d.id, {lastSeenAt: now, lastError: null});
    this.live.readingsArrived(d.id);
    return null;
  }

  private async notifySensors(userId: string, problems: SensorProblem[]) {
    const title = problems.length === 1 ? `${problems[0]!.name} stopped updating` : `${problems.length} Govee sensors stopped updating`;
    await this.notify(userId, title, problems.map(p => `${p.name}: ${p.error}`).join('\n'));
  }

  private async notify(userId: string, title: string, body: string) {
    await this.notifications
      .notify(userId, {title, body, url: '/settings'})
      .catch(e => this.log.warn(`user ${userId}: Govee notice failed: ${errorMessage(e)}`));
  }

  private async secrets(userId: string): Promise<Secrets> {
    const [u] = await this.db.select({keyEnc: users.goveeApiKeyEnc, passwordHash: users.passwordHash}).from(users).where(eq(users.id, userId));
    return u ?? {keyEnc: null, passwordHash: null};
  }

  private async readKey({keyEnc, passwordHash}: Secrets): Promise<string | null> {
    if (!keyEnc || !passwordHash) return null;
    return decryptSecret(keyEnc, passwordHash).catch(() => null);
  }

  private async setUserError(userId: string, msg: string): Promise<PollResult> {
    this.log.warn(`user ${userId}: ${msg}`);
    const {lastError} = await this.account(userId);
    const [connected] = await this.db
      .update(users)
      .set({goveeLastError: msg})
      .where(and(eq(users.id, userId), isNotNull(users.goveeApiKeyEnc)))
      .returning({id: users.id});
    if (connected && msg !== lastError) this.live.devicesChanged(userId);
    if (connected && (!lastError || lastError.endsWith(SENSORS_FAILED))) await this.notify(userId, 'Govee stopped syncing', msg);
    return {updated: 0, error: msg};
  }

  private async syncDevices(userId: string, list: GoveeDevice[]) {
    for (const d of list) {
      const name = d.deviceName?.trim() || d.sku;
      await this.db
        .insert(devices)
        .values({ownerId: userId, kind: 'govee', name, externalId: d.device, model: d.sku})
        .onConflictDoUpdate({target: [devices.ownerId, devices.kind, devices.externalId], set: {name, model: d.sku}});
    }
  }

  private async updateUser(userId: string, set: Partial<typeof users.$inferInsert>) {
    await this.db.update(users).set(set).where(eq(users.id, userId));
  }

  private async setDevice(id: string, set: Partial<typeof devices.$inferInsert>) {
    await this.db.update(devices).set(set).where(eq(devices.id, id));
  }
}
