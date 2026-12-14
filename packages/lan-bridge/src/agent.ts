import {networkInterfaces} from 'node:os';
import {env, errorMessage, list, startAgent} from '@ex-operato/bridge-kit';
import {BRIDGE_HERPSTATS, BRIDGE_STATUS, type BridgeHerpstatsResult} from '@snake/shared';

const VERSION = 2;
const POLL_MS = 30_000;
const DISCOVER_MS = 10 * 60_000;
const DISCOVER_IDLE_MS = 2 * 60_000;
const PROBE_TIMEOUT_MS = 2_500;
const READ_TIMEOUT_MS = 8_000;
const PROBE_CONCURRENCY = 48;
const MAX_SUBNET_HOSTS = 1024;
const MAX_STATUS_BYTES = 64_000;
const LOST_AFTER_FAILURES = 4;

const EXTRA_HOSTS = list(env('HERPSTAT_HOSTS'));
const SUBNETS = list(env('SCAN_SUBNETS'));

const agent = await startAgent({name: 'Snake bridge', version: VERSION, agentFile: 'agent.ts'});
const log = (...a: unknown[]) => agent.log(a.map(String).join(' '));

interface Status {
  system: {mac: string; nickname?: string; numberofoutputs?: number};
}
interface Unit {
  mac: string;
  host: string;
  nickname?: string;
  outputs?: number;
  failures: number;
}

const units = new Map<string, Unit>();
const disabledHosts = new Set<string>();
const names = new Map<string, string>();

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

async function readStatus(host: string, timeoutMs: number): Promise<{text: string; status: Status} | 'disabled' | null> {
  try {
    const res = await fetch(`http://${host}/RAWSTATUS`, {signal: AbortSignal.timeout(timeoutMs)});
    if (res.status === 501) return 'disabled';
    if (!res.ok || Number(res.headers.get('content-length') ?? 0) > MAX_STATUS_BYTES) return null;
    const text = await readCapped(res);
    if (text === null) return null;
    const status = JSON.parse(text) as Status;
    return typeof status?.system?.mac === 'string' ? {text, status} : null;
  } catch {
    return null;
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

function remember(host: string, s: Status) {
  const mac = s.system.mac.toUpperCase();
  const prev = units.get(mac);
  if (!prev) log(`Found Herpstat ${mac} (${s.system.nickname ?? 'no nickname'}) at ${host}`);
  else if (prev.host !== host) log(`Herpstat ${mac} moved ${prev.host} → ${host}`);
  for (const u of units.values()) if (u.mac !== mac && u.host === host) u.failures = LOST_AFTER_FAILURES;
  units.set(mac, {...prev, mac, host, nickname: s.system.nickname?.trim() || undefined, outputs: s.system.numberofoutputs, failures: 0});
}

async function discover() {
  const healthy = new Set([...units.values()].filter(u => u.failures === 0).map(u => u.host));
  const subnets = SUBNETS.length ? SUBNETS : localSubnets();
  const targets = [...new Set([...EXTRA_HOSTS, ...subnets.flatMap(hostsIn)])].filter(h => !healthy.has(h));
  log(`Scanning ${targets.length} addresses on ${subnets.join(', ') || 'no subnets'}${EXTRA_HOSTS.length ? ` + ${EXTRA_HOSTS.join(', ')}` : ''}`);
  await pool(targets, PROBE_CONCURRENCY, async host => {
    const r = await readStatus(host, PROBE_TIMEOUT_MS);
    if (r === 'disabled') {
      if (!disabledHosts.has(host))
        log(`${host} has /RAWSTATUS disabled. On the Herpstat: ADMIN → Show Advanced Status Integration Options → Enable /RAWSTATUS Page`);
      disabledHosts.add(host);
    } else if (r) {
      disabledHosts.delete(host);
      remember(host, r.status);
    }
  });
  log(`${units.size} Herpstat${units.size === 1 ? '' : 's'} known`);
}

async function sync() {
  const herpstats = [...units.values()].map(({mac, host, nickname, outputs}) => ({mac, host, nickname, outputs}));
  return agent.publish(BRIDGE_HERPSTATS, {herpstats});
}

async function poll(): Promise<{resync: boolean; rediscover: boolean}> {
  let resync = false;
  let rediscover = false;
  await Promise.all(
    [...units.values()].map(async u => {
      const r = await readStatus(u.host, READ_TIMEOUT_MS);
      if (!r || r === 'disabled') {
        u.failures++;
        if (u.failures === LOST_AFTER_FAILURES) {
          log(`Lost Herpstat ${u.mac} at ${u.host}${r === 'disabled' ? ' (/RAWSTATUS disabled)' : ''}; rescanning`);
          rediscover = true;
        }
        return;
      }
      if (r.status.system.mac.toUpperCase() !== u.mac) {
        remember(u.host, r.status);
        rediscover = resync = true;
        return;
      }
      if (u.failures >= LOST_AFTER_FAILURES) log(`Herpstat ${u.mac} is back at ${u.host}`);
      u.failures = 0;
      try {
        if (!(await agent.publish(BRIDGE_STATUS, {mac: u.mac, body: r.text}))) resync = true;
      } catch (e) {
        log(`Status for ${u.mac} failed: ${errorMessage(e)}`);
      }
    }),
  );
  return {resync, rediscover};
}

let nextDiscover = 0;
let needSync = true;
agent.on<BridgeHerpstatsResult>(BRIDGE_HERPSTATS, ({herpstats}) => {
  for (const h of herpstats) {
    if (names.get(h.mac) !== h.name) log(`${h.mac} → "${h.name}"`);
    names.set(h.mac, h.name);
  }
});
agent.onReady(() => {
  needSync = true;
  agent.wake();
});

await agent.run(async () => {
  const started = Date.now();
  if (started >= nextDiscover) {
    await discover();
    nextDiscover = Date.now() + (units.size ? DISCOVER_MS : DISCOVER_IDLE_MS);
    needSync = true;
  }
  if (needSync) needSync = !(await sync());
  const r = await poll();
  if (r.rediscover) nextDiscover = 0;
  if (r.resync) needSync = true;
  return Math.max(1_000, POLL_MS - (Date.now() - started));
});
