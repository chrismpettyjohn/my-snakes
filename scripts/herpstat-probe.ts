import {join} from 'node:path';
import {Socket} from 'node:net';
import {mkdirSync, writeFileSync} from 'node:fs';

const POLL_MS = 10_000;
const DEADLINE_MS = 8_000;
const HOST_GAP_MS = 250;
const SUMMARY_MS = 5 * 60_000;
const MAX_BYTES = 64_000;
const SNIPPET = 80;
const DEFAULT_HOSTS = ['192.168.1.141', '192.168.1.143', '192.168.1.154', '192.168.1.175'];

const HOSTS = (process.env.HERPSTAT_HOSTS ?? '')
  .split(',')
  .map(h => h.trim())
  .filter(Boolean);
const hosts = HOSTS.length ? HOSTS : DEFAULT_HOSTS;
const captureDir = join(import.meta.dir, '..', 'logs', 'herpstat-probe');
mkdirSync(captureDir, {recursive: true});

type Phase = 'body' | 'connect' | 'headers' | 'sent';
type Cls =
  | 'disabled'
  | 'malformed'
  | 'ok'
  | 'partial'
  | 'refused'
  | 'reset_before_headers'
  | 'stalled'
  | 'too_large'
  | 'unreachable'
  | 'wrong_unit'
  | `http_${number}`;

interface Raw {
  bytes: Buffer;
  closedBy: 'deadline' | 'done' | 'fin' | 'rst' | 'error';
  code?: number;
  connectMs?: number;
  contentLength?: number;
  error?: string;
  errorCode?: string;
  firstByteMs?: number;
  headerEnd: number;
  phase: Phase;
  totalMs: number;
}

interface Output {
  max?: number;
  min?: number;
  temp?: number;
}

interface Status {
  [key: string]: unknown;
  system: {mac: string; nickname?: string; powerresets?: number};
}

interface Result {
  bodyBytes: number;
  cls: Cls;
  detail?: string;
  raw: Raw;
  status?: Status;
}

interface HostState {
  disabled: boolean;
  lastOkAt?: number;
  latencies: number[];
  mac?: string;
  nickname?: string;
  outage?: {classes: Map<string, number>; failures: number; rebooted?: string; start: number};
  outputs?: Record<string, Output>;
  powerresets?: number;
  tally: Map<string, number>;
}

const state = new Map<string, HostState>(hosts.map(h => [h, {disabled: false, latencies: [], tally: new Map()} satisfies HostState]));

const now = () => new Date().toISOString();
const emit = (...parts: unknown[]) => console.log(now(), ...parts);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function read(host: string): Promise<Raw> {
  return new Promise(resolve => {
    const started = performance.now();
    const ms = () => Math.round(performance.now() - started);
    const chunks: Buffer[] = [];
    let size = 0;
    let phase: Phase = 'connect';
    let headerEnd = -1;
    let code: number | undefined;
    let contentLength: number | undefined;
    let connectMs: number | undefined;
    let firstByteMs: number | undefined;
    let settled = false;
    const socket = new Socket();

    const finish = (closedBy: Raw['closedBy'], err?: NodeJS.ErrnoException) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolve({
        bytes: Buffer.concat(chunks),
        closedBy,
        code,
        connectMs,
        contentLength,
        error: err?.message,
        errorCode: err?.code,
        firstByteMs,
        headerEnd,
        phase,
        totalMs: ms(),
      });
    };

    const timer = setTimeout(() => finish('deadline'), DEADLINE_MS);

    socket.once('connect', () => {
      connectMs = ms();
      socket.write(`GET /RAWSTATUS HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\nAccept: */*\r\n\r\n`);
      phase = 'sent';
    });

    socket.on('data', (chunk: Buffer) => {
      firstByteMs ??= ms();
      chunks.push(chunk);
      size += chunk.length;
      if (size > MAX_BYTES) return finish('done');
      if (headerEnd < 0) {
        phase = 'headers';
        const buf = Buffer.concat(chunks);
        const idx = buf.indexOf('\r\n\r\n');
        if (idx < 0) return;
        headerEnd = idx + 4;
        const head = buf.subarray(0, idx).toString('latin1');
        code = Number(/^HTTP\/\d\.\d (\d{3})/.exec(head)?.[1]) || undefined;
        const cl = /^content-length:\s*(\d+)/im.exec(head)?.[1];
        contentLength = cl === undefined ? undefined : Number(cl);
        phase = 'body';
      }
      if (contentLength !== undefined && size - headerEnd >= contentLength) finish('done');
    });

    socket.once('end', () => finish('fin'));
    socket.once('error', (err: NodeJS.ErrnoException) => finish(err.code === 'ECONNRESET' ? 'rst' : 'error', err));
    socket.connect({host, port: 80});
  });
}

function parseFailure(text: string, err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const pos = Number(/position (\d+)/.exec(msg)?.[1]);
  const at = Number.isFinite(pos) ? text.slice(Math.max(0, pos - SNIPPET / 2), pos + SNIPPET / 2) : text.slice(-SNIPPET);
  return `${msg} near ${JSON.stringify(at)}`;
}

function classify(host: string, raw: Raw): Result {
  const bodyBytes = raw.headerEnd < 0 ? 0 : raw.bytes.length - raw.headerEnd;
  const base = {bodyBytes, raw};
  const how = raw.errorCode ?? raw.closedBy;

  if (raw.phase === 'connect') {
    if (raw.errorCode === 'ECONNREFUSED') return {...base, cls: 'refused'};
    return {...base, cls: 'unreachable', detail: how};
  }
  if (raw.headerEnd < 0) {
    const detail = `${how} in ${raw.phase} after ${raw.bytes.length}B`;
    return {...base, cls: raw.closedBy === 'deadline' ? 'stalled' : 'reset_before_headers', detail};
  }
  if (raw.bytes.length > MAX_BYTES) return {...base, cls: 'too_large'};
  if (raw.code === 501) return {...base, cls: 'disabled'};
  if (raw.code !== 200) return {...base, cls: `http_${raw.code ?? 0}`};

  const text = raw.bytes.subarray(raw.headerEnd).toString('utf8');
  if (raw.contentLength !== undefined && bodyBytes < raw.contentLength) {
    const cls = raw.closedBy === 'deadline' ? 'stalled' : 'partial';
    return {...base, cls, detail: `${how} at ${bodyBytes}/${raw.contentLength}B tail=${JSON.stringify(text.slice(-SNIPPET))}`};
  }
  let status: Status;
  try {
    status = JSON.parse(text) as Status;
  } catch (e) {
    return {...base, cls: 'malformed', detail: parseFailure(text, e)};
  }
  if (typeof status?.system?.mac !== 'string') return {...base, cls: 'malformed', detail: 'no system.mac'};
  const known = state.get(host)?.mac;
  if (known && known !== status.system.mac.toUpperCase()) return {...base, cls: 'wrong_unit', detail: `${known} → ${status.system.mac}`, status};
  return {...base, cls: 'ok', status};
}

function outputsOf(status: Status): Record<string, Output> {
  const out: Record<string, Output> = {};
  for (const [key, v] of Object.entries(status)) {
    if (!key.startsWith('output') || typeof v !== 'object' || v === null) continue;
    const o = v as Record<string, unknown>;
    const num = (k: string) => (typeof o[k] === 'number' ? (o[k] as number) : undefined);
    out[key] = {max: num('probereadingTEMPMAX'), min: num('probereadingTEMPMIN'), temp: num('probereadingTEMP')};
  }
  return out;
}

const spread = (o: Output) => (o.max !== undefined && o.min !== undefined ? o.max - o.min : undefined);

function rebootEvidence(s: HostState, status: Status): string | undefined {
  const resets = status.system.powerresets;
  if (s.powerresets !== undefined && resets !== undefined && resets > s.powerresets) return `power (powerresets ${s.powerresets} → ${resets})`;
  if (!s.outputs) return undefined;
  const next = outputsOf(status);
  const keys = Object.keys(next).filter(k => s.outputs?.[k]);
  if (!keys.length) return undefined;
  const hadRange = keys.some(k => (spread(s.outputs![k]!) ?? 0) > 0.5);
  const collapsed = keys.every(k => {
    const sp = spread(next[k]!);
    const prev = spread(s.outputs![k]!);
    return sp !== undefined && prev !== undefined && sp < prev && sp <= 0.3;
  });
  return hadRange && collapsed ? 'soft (min/max readings reset, powerresets unchanged)' : undefined;
}

function label(o: NonNullable<HostState['outage']>): string {
  const kinds = [...o.classes.keys()];
  if (o.rebooted) return 'CRASH';
  if (kinds.every(k => k === 'unreachable')) return 'NETWORK DROP';
  if (kinds.every(k => k === 'refused')) return 'WEB SERVER DOWN (no reboot evidence)';
  if (o.failures === 1) return 'WEB-SERVER HICCUP';
  return 'UNSTABLE (no reboot evidence)';
}

function capture(host: string, r: Result) {
  const file = join(captureDir, `${host}-${now().replace(/[:.]/g, '-')}-${r.cls}.txt`);
  const meta = {...r.raw, bytes: r.raw.bytes.length, cls: r.cls, detail: r.detail};
  writeFileSync(file, `${JSON.stringify(meta, null, 2)}\n\n----- raw -----\n${r.raw.bytes.toString('latin1')}`);
}

const fmtSeq = (m: Map<string, number>) => [...m].map(([k, n]) => `${k}×${n}`).join(', ');

function record(host: string, r: Result) {
  const s = state.get(host)!;
  s.tally.set(r.cls, (s.tally.get(r.cls) ?? 0) + 1);
  if (r.cls === 'ok') s.latencies.push(r.raw.totalMs);
  if (r.status) s.nickname = r.status.system.nickname?.trim() || s.nickname;

  const {raw} = r;
  const len = r.raw.headerEnd < 0 ? '-' : `${r.bodyBytes}/${raw.contentLength ?? '?'}`;
  emit(
    host.padEnd(15),
    (s.nickname ?? '?').padEnd(14),
    r.cls.padEnd(20),
    String(raw.code ?? '-').padEnd(3),
    len.padEnd(11),
    `conn=${raw.connectMs ?? '-'}ms ttfb=${raw.firstByteMs ?? '-'}ms total=${raw.totalMs}ms`,
    r.detail ? `| ${r.detail}` : '',
  );
  if (r.cls !== 'ok' && !(r.cls === 'disabled' && s.disabled)) capture(host, r);

  if (r.cls === 'disabled') {
    if (!s.disabled) emit(host, 'DISABLED: /RAWSTATUS returned 501; not an outage');
    s.disabled = true;
    return;
  }
  if (s.disabled) {
    emit(host, 'ENABLED: /RAWSTATUS no longer returns 501');
    s.disabled = false;
  }

  if (r.cls !== 'ok' || !r.status) {
    if (!s.outage) {
      s.outage = {classes: new Map(), failures: 0, start: Date.now()};
      emit(host, `OUTAGE START (${r.cls})`);
    }
    s.outage.failures++;
    s.outage.classes.set(r.cls, (s.outage.classes.get(r.cls) ?? 0) + 1);
    return;
  }

  const reboot = rebootEvidence(s, r.status);
  if (reboot) emit(host, `REBOOT ${reboot}`);
  if (s.outage) {
    s.outage.rebooted = reboot;
    const secs = Math.round((Date.now() - s.outage.start) / 1000);
    emit(host, `OUTAGE END after ${secs}s: ${label(s.outage)} [${fmtSeq(s.outage.classes)}]${reboot ? ` reboot=${reboot}` : ''}`);
    s.outage = undefined;
  } else if (reboot) {
    emit(host, 'REBOOT without any failed poll (reboot finished within one 10s interval)');
  }
  s.mac = r.status.system.mac.toUpperCase();
  s.powerresets = r.status.system.powerresets;
  s.outputs = outputsOf(r.status);
  s.lastOkAt = Date.now();
}

function summary() {
  emit('===== summary =====');
  for (const [host, s] of state) {
    const lat = [...s.latencies].sort((a, b) => a - b);
    const p = (q: number) => lat[Math.min(lat.length - 1, Math.floor(q * lat.length))] ?? '-';
    emit(
      host.padEnd(15),
      (s.nickname ?? '?').padEnd(14),
      fmtSeq(s.tally) || 'no polls',
      `| ok latency p50=${p(0.5)}ms p95=${p(0.95)}ms max=${lat.at(-1) ?? '-'}ms`,
      s.outage ? `| IN OUTAGE ${Math.round((Date.now() - s.outage.start) / 1000)}s` : '',
    );
  }
}

let running = true;
for (const sig of ['SIGINT', 'SIGTERM'] as const)
  process.on(sig, () => {
    if (!running) process.exit(0);
    running = false;
    summary();
    process.exit(0);
  });

emit(`Polling ${hosts.join(', ')} every ${POLL_MS / 1000}s (deadline ${DEADLINE_MS / 1000}s, no retries)`);
setInterval(summary, SUMMARY_MS);

while (running) {
  const tick = Date.now();
  for (const [i, host] of hosts.entries()) {
    if (i) await sleep(HOST_GAP_MS);
    record(host, classify(host, await read(host)));
  }
  await sleep(Math.max(0, POLL_MS - (Date.now() - tick)));
}
