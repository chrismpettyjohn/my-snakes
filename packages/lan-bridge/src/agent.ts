import {join} from 'node:path';
import {networkInterfaces} from 'node:os';
import {existsSync, writeFileSync} from 'node:fs';
import {env, errorMessage, list, startAgent, type Agent} from '@ex-operato/bridge-kit';
import {
  BRIDGE_FAILED,
  BRIDGE_HERPSTATS,
  BRIDGE_LOGS,
  BRIDGE_POLL,
  BRIDGE_POLLED,
  BRIDGE_SCAN,
  BRIDGE_SCANNED,
  BRIDGE_STATUS,
  firmwareOf,
  parseRawStatus,
  type BridgeHerpstatsResult,
  type BridgeLogsInput,
  type BridgePollInput,
  type RawStatus,
} from '@snake/shared';

const VERSION = 5;
const POLL_MS = 60_000;
const MAX_ATTEMPTS = 4;
const RETRY_BASE_MS = 60_000;
const RETRY_MAX_MS = 5 * 60_000;
const PROBE_TIMEOUT_MS = 2_500;
const READ_TIMEOUT_MS = 8_000;
const SYNC_READ_TIMEOUT_MS = 1_200;
const PROBE_CONCURRENCY = 48;
const MAX_SUBNET_HOSTS = 1024;
const MAX_STATUS_BYTES = 64_000;
const LOG_BUFFER = 5_000;
const LOG_BATCH = 500;
const LOG_MAX_CHARS = 2_000;
const LOG_FLUSH_DELAY_MS = 2_000;

const EXTRA_HOSTS = list(env('HERPSTAT_HOSTS'));
const SUBNETS = list(env('SCAN_SUBNETS'));
const SCANNED_MARKER = join(import.meta.dir, '.first-scan-done');
const DISABLED_STATUSES = new Set([404, 501]);
const ENABLE_RAWSTATUS = 'On the Herpstat: ADMIN → Show Advanced Status Integration Options → Enable /RAWSTATUS Page';
const NONE_FOUND =
  'No Herpstats found. Turn on /RAWSTATUS (ADMIN → Show Advanced Status Integration Options → Enable /RAWSTATUS Page), make sure the unit is on this network, then run Scan for Herpstats from the bridge menu.';

type LogLine = BridgeLogsInput['lines'][number];

const pending: LogLine[] = [];
let dropped = 0;
let flushing = false;
let flushTimer: ReturnType<typeof setTimeout> | undefined;
const link: {agent?: Agent} = {};

function shipLog(message: string) {
  const at = new Date().toISOString();
  console.log(at, message);
  pending.push({at, message: message.slice(0, LOG_MAX_CHARS)});
  if (pending.length > LOG_BUFFER) dropped += pending.splice(0, pending.length - LOG_BUFFER).length;
  flushTimer ??= setTimeout(() => void flushLogs(), LOG_FLUSH_DELAY_MS);
}

async function flushLogs() {
  clearTimeout(flushTimer);
  flushTimer = undefined;
  if (flushing || !link.agent?.connected) return;
  flushing = true;
  try {
    if (dropped) {
      pending.unshift({at: new Date().toISOString(), message: `${dropped} log lines dropped while offline`});
      dropped = 0;
    }
    while (pending.length) {
      const lines = pending.slice(0, LOG_BATCH);
      if (!(await link.agent.publish(BRIDGE_LOGS, {lines}))) break;
      pending.splice(0, lines.length);
    }
  } catch (e) {
    console.log(new Date().toISOString(), `Log upload failed: ${errorMessage(e)}`);
  } finally {
    flushing = false;
  }
}

const agent = await startAgent({name: 'Snake bridge', version: VERSION, agentFile: 'agent.ts', log: shipLog});
link.agent = agent;
const log = (...a: unknown[]) => agent.log(a.map(String).join(' '));

const nicknameOf = (s: RawStatus) => s.system.nickname?.trim() || undefined;
const fw = (firmware?: string) => (firmware ? `v${firmware}` : 'unknown firmware');
interface Unit {
  mac: string;
  host: string;
  nickname?: string;
  outputs?: number;
  firmware?: string;
  failures: number;
  retryAt: number;
  lastError?: string;
  disabled?: boolean;
  paused: boolean;
  reported: boolean;
}

type Read = {text: string; status: RawStatus} | {error: string; disabled?: boolean};

const units = new Map<string, Unit>();
const disabledHosts = new Set<string>();
const server = new Map<string, {name: string; paused: boolean}>();

const retryDelay = (failures: number) => Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** (failures - 1));

const ipToInt = (ip: string) => ip.split('.').reduce((n, o) => n * 256 + Number(o), 0);
const intToIp = (n: number) => [24, 16, 8, 0].map(s => (n >>> s) & 255).join('.');
const prefixOf = (mask: string) => (mask.includes('.') ? [...ipToInt(mask).toString(2)].filter(b => b === '1').length : Number(mask));

function hostsIn(cidr: string): string[] {
  const [ip, mask = '24'] = cidr.split('/');
  if (!ip || !/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return [];
  let prefix = prefixOf(mask);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return [];
  if (2 ** (32 - prefix) > MAX_SUBNET_HOSTS) prefix = 24;
  const size = 2 ** (32 - prefix);
  if (size <= 2) return [ip];
  const base = Math.floor(ipToInt(ip) / size) * size;
  return Array.from({length: size - 2}, (_, i) => intToIp(base + i + 1));
}

function localSubnets(): string[] {
  return Object.entries(networkInterfaces())
    .filter(([name]) => !/^(docker|br-|veth|lo)/.test(name))
    .flatMap(([, addrs]) => addrs ?? [])
    .filter(a => a.family === 'IPv4' && !a.internal && a.cidr)
    .map(a => a.cidr!);
}

async function readCapped(res: Response): Promise<string | null> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_STATUS_BYTES) {
      void reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function readStatus(host: string, timeoutMs: number): Promise<Read> {
  try {
    const res = await fetch(`http://${host}/RAWSTATUS`, {
      signal: AbortSignal.timeout(timeoutMs),
      keepalive: false,
      headers: {Connection: 'close'},
    });
    if (DISABLED_STATUSES.has(res.status)) {
      void res.body?.cancel().catch(() => {});
      return {error: `/RAWSTATUS disabled (HTTP ${res.status})`, disabled: true};
    }
    if (!res.ok || Number(res.headers.get('content-length') ?? 0) > MAX_STATUS_BYTES) {
      void res.body?.cancel().catch(() => {});
      return {error: res.ok ? 'response too large' : `HTTP ${res.status}`};
    }
    const text = await readCapped(res);
    if (text === null) return {error: 'response too large'};
    const parsed = parseRawStatus(text);
    return parsed ? {text: parsed.json, status: parsed.status} : {error: 'unrecognized response'};
  } catch (e) {
    return {error: e instanceof Error && e.name === 'TimeoutError' ? 'timed out' : errorMessage(e)};
  }
}

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({length: Math.min(size, items.length)}, async () => {
      while (i < items.length) await fn(items[i++]!);
    }),
  );
}

function remember(host: string, s: RawStatus) {
  const mac = s.system.mac.toUpperCase();
  const prev = units.get(mac);
  const firmware = firmwareOf(s);
  if (!prev) log(`Found Herpstat ${mac} (${s.system.nickname ?? 'no nickname'}) at ${host}, ${fw(firmware)}`);
  else if (prev.host !== host) log(`Herpstat ${mac} moved ${prev.host} → ${host}`);
  if (prev?.firmware && firmware && prev.firmware !== firmware) log(`Herpstat ${mac} firmware ${fw(prev.firmware)} → ${fw(firmware)}`);
  for (const u of units.values()) if (u.mac !== mac && u.host === host) units.delete(u.mac);
  const paused = prev?.paused ?? server.get(mac)?.paused ?? false;
  units.set(mac, {
    mac,
    host,
    nickname: nicknameOf(s),
    outputs: s.system.numberofoutputs,
    firmware,
    failures: 0,
    retryAt: 0,
    paused,
    reported: prev?.reported ?? true,
  });
}

async function discover() {
  const before = units.size;
  const known = new Set([...units.values()].map(u => u.host));
  const subnets = SUBNETS.length ? SUBNETS : localSubnets();
  const targets = [...new Set([...EXTRA_HOSTS, ...subnets.flatMap(hostsIn)])].filter(h => !known.has(h));
  log(`Scanning ${targets.length} addresses on ${subnets.join(', ') || 'no subnets'}${EXTRA_HOSTS.length ? ` + ${EXTRA_HOSTS.join(', ')}` : ''}`);
  const newlyDisabled: string[] = [];
  await pool(targets, PROBE_CONCURRENCY, async host => {
    const r = await readStatus(host, PROBE_TIMEOUT_MS);
    if ('status' in r) {
      disabledHosts.delete(host);
      remember(host, r.status);
    } else if (r.disabled) {
      if (!disabledHosts.has(host)) newlyDisabled.push(host);
      disabledHosts.add(host);
    }
  });
  if (newlyDisabled.length)
    log(`No /RAWSTATUS at ${newlyDisabled.sort().join(', ')}; if any of these is a Herpstat, it has /RAWSTATUS disabled. ${ENABLE_RAWSTATUS}`);
  const found = units.size - before;
  log(`Scan finished: ${found} new, ${units.size} Herpstat${units.size === 1 ? '' : 's'} known`);
  if (!units.size) log(NONE_FOUND);
  try {
    writeFileSync(SCANNED_MARKER, new Date().toISOString());
  } catch (e) {
    log(`Couldn't record the first scan: ${errorMessage(e)}`);
  }
  await agent.publish(BRIDGE_SCANNED, {found, known: units.size}).catch(e => log(`Reporting the scan failed: ${errorMessage(e)}`));
}

async function sync() {
  const herpstats = [...units.values()].map(({mac, host, nickname, outputs, firmware}) => ({mac, host, nickname, outputs, firmware}));
  return agent.publish(BRIDGE_HERPSTATS, {herpstats});
}

async function reportPaused() {
  for (const u of units.values()) {
    if (!u.paused || u.reported) continue;
    try {
      u.reported = await agent.publish(BRIDGE_FAILED, {
        mac: u.mac,
        attempts: u.disabled ? 1 : MAX_ATTEMPTS,
        error: (u.lastError ?? 'unreachable').slice(0, 500),
        disabled: u.disabled,
      });
    } catch (e) {
      log(`Reporting ${u.mac} failed: ${errorMessage(e)}`);
    }
  }
}

async function poll(): Promise<{resync: boolean}> {
  let resync = false;
  const now = Date.now();
  await Promise.all(
    [...units.values()]
      .filter(u => !u.paused && u.retryAt <= now)
      .map(async u => {
        const r = await readStatus(u.host, READ_TIMEOUT_MS);
        if (!('status' in r)) {
          u.failures++;
          u.lastError = r.error;
          u.disabled = r.disabled;
          if (r.disabled) {
            u.paused = true;
            u.reported = false;
            log(
              `Pausing Herpstat ${u.mac} at ${u.host}: ${r.error}. ${ENABLE_RAWSTATUS}, then resume it from the dashboard. If it moved to a new address, run Scan from the bridge menu`,
            );
          } else if (u.failures >= MAX_ATTEMPTS) {
            u.paused = true;
            u.reported = false;
            log(
              `Pausing Herpstat ${u.mac} at ${u.host} after ${u.failures} failed reads (${r.error}); if it moved to a new address, run Scan from the bridge menu, then resume it from the dashboard`,
            );
          } else {
            u.retryAt = Date.now() + retryDelay(u.failures);
            log(
              `Herpstat ${u.mac} at ${u.host}: ${r.error}; retry ${u.failures + 1}/${MAX_ATTEMPTS} in ${Math.round(retryDelay(u.failures) / 1000)}s`,
            );
          }
          return;
        }
        if (r.status.system.mac.toUpperCase() !== u.mac) {
          remember(u.host, r.status);
          resync = true;
          return;
        }
        const firmware = firmwareOf(r.status);
        if (firmware !== u.firmware) {
          if (u.firmware && firmware) log(`Herpstat ${u.mac} firmware ${fw(u.firmware)} → ${fw(firmware)}`);
          else if (firmware) log(`Herpstat ${u.mac} at ${u.host} is on ${fw(firmware)}`);
        }
        if (nicknameOf(r.status) !== u.nickname || r.status.system.numberofoutputs !== u.outputs || firmware !== u.firmware) {
          u.nickname = nicknameOf(r.status);
          u.outputs = r.status.system.numberofoutputs;
          u.firmware = firmware;
          resync = true;
        }
        if (u.failures) log(`Herpstat ${u.mac} recovered at ${u.host}`);
        u.failures = 0;
        u.retryAt = 0;
        try {
          if (!(await agent.publish(BRIDGE_STATUS, {mac: u.mac, body: r.text}))) resync = true;
        } catch (e) {
          log(`Status for ${u.mac} failed: ${errorMessage(e)}`);
        }
      }),
  );
  await reportPaused();
  return {resync};
}

let nextDiscover = Infinity;
let needSync = true;
let seeded = false;
agent.on<BridgeHerpstatsResult>(BRIDGE_HERPSTATS, ({herpstats}) => {
  if (!seeded) {
    seeded = true;
    for (const h of herpstats) {
      if (!h.host || units.has(h.mac) || [...units.values()].some(u => u.host === h.host)) continue;
      units.set(h.mac, {mac: h.mac, host: h.host, failures: 0, retryAt: 0, paused: h.paused, reported: true});
    }
    if (units.size) log(`${units.size} Herpstat${units.size === 1 ? '' : 's'} known from the dashboard; not scanning`);
    else if (!existsSync(SCANNED_MARKER)) nextDiscover = 0;
    else log(NONE_FOUND);
    agent.wake();
  }
  for (const h of herpstats) {
    if (server.get(h.mac)?.name !== h.name) log(`${h.mac} → "${h.name}"`);
    server.set(h.mac, {name: h.name, paused: h.paused});
    const u = units.get(h.mac);
    if (!u) continue;
    if (h.host && h.host !== u.host) {
      log(`Herpstat ${u.mac} moved ${u.host} → ${h.host} (set from the dashboard)`);
      for (const other of units.values()) if (other.mac !== u.mac && other.host === h.host) units.delete(other.mac);
      Object.assign(u, {host: h.host, failures: 0, retryAt: 0});
      agent.wake();
    }
    if (h.paused && !u.paused) {
      u.paused = u.reported = true;
      log(`Herpstat ${u.mac} is paused on the dashboard; not polling it`);
    } else if (!h.paused && u.paused && u.reported) {
      Object.assign(u, {paused: false, reported: true, failures: 0, retryAt: 0, lastError: undefined, disabled: undefined});
      log(`Herpstat ${u.mac} resumed from the dashboard`);
      agent.wake();
    }
  }
});
agent.on(BRIDGE_SCAN, () => {
  log('Scan requested from the dashboard');
  nextDiscover = 0;
  agent.wake();
});
async function syncNow(u: Unit, requestId: string) {
  log(`Sync requested from the dashboard for Herpstat ${u.mac} at ${u.host}`);
  const r = u.paused ? {error: 'paused on this bridge'} : await readStatus(u.host, SYNC_READ_TIMEOUT_MS);
  if ('status' in r && r.status.system.mac.toUpperCase() !== u.mac) {
    remember(u.host, r.status);
    needSync = true;
    agent.wake();
    return agent.publish(BRIDGE_POLLED, {requestId, mac: u.mac, error: `another Herpstat now answers at ${u.host}`});
  }
  if (!('status' in r)) {
    log(`Sync of Herpstat ${u.mac} failed: ${r.error}`);
    return agent.publish(BRIDGE_POLLED, {requestId, mac: u.mac, error: r.error});
  }
  if (u.failures) log(`Herpstat ${u.mac} recovered at ${u.host}`);
  u.failures = 0;
  u.retryAt = 0;
  return agent.publish(BRIDGE_POLLED, {requestId, mac: u.mac, body: r.text});
}

agent.on<BridgePollInput>(BRIDGE_POLL, ({mac, requestId}) => {
  const u = units.get(mac.toUpperCase());
  if (u) void syncNow(u, requestId).catch(e => log(`Sync of Herpstat ${u.mac} failed: ${errorMessage(e)}`));
});
agent.onReady(() => {
  void flushLogs();
  needSync = true;
  agent.wake();
});

await agent.run(async () => {
  const started = Date.now();
  if (needSync) needSync = !(await sync());
  if (!seeded) {
    needSync = true;
    return 5_000;
  }
  if (started >= nextDiscover) {
    await discover();
    nextDiscover = Infinity;
    needSync = true;
  }
  if (needSync) needSync = !(await sync());
  const r = await poll();
  if (r.resync) needSync = true;
  void flushLogs();
  return Math.max(1_000, POLL_MS - (Date.now() - started));
});
