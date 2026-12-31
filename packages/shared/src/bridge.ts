import {z} from 'zod';
import type {Bridge} from '@ex-operato/api-kit/contracts';

const Mac = z
  .string()
  .regex(/^([0-9a-f]{2}[:-]?){5}[0-9a-f]{2}$/i)
  .transform(s => s.toUpperCase());

const Herpstats = z
  .array(
    z.object({
      mac: Mac,
      host: z.string().max(255).optional(),
      nickname: z.string().max(80).optional(),
      outputs: z.number().int().min(1).max(16).optional(),
      firmware: z.string().max(40).optional(),
    }),
  )
  .max(64);

export const BridgeSyncInput = z.object({
  hostname: z.string().max(120).optional(),
  version: z.number().int().optional(),
  herpstats: Herpstats,
});
export type BridgeSyncInput = z.infer<typeof BridgeSyncInput>;

export interface BridgeSyncResult {
  herpstats: {mac: string; deviceId: string; name: string; webhook: {url: string; apiKey: string}}[];
}

export const BRIDGE_HERPSTATS = 'herpstats';
export const BRIDGE_STATUS = 'status';
export const BRIDGE_FAILED = 'failed';
export const BRIDGE_LOGS = 'logs';
export const BRIDGE_SCAN = 'scan';
export const BRIDGE_SCANNED = 'scanned';
export const BRIDGE_POLL = 'poll';
export const BRIDGE_POLLED = 'polled';

export const BridgeHerpstatsInput = z.object({herpstats: Herpstats});
export type BridgeHerpstatsInput = z.infer<typeof BridgeHerpstatsInput>;

export interface BridgeHerpstatsResult {
  herpstats: {mac: string; name: string; paused: boolean; host: string | null}[];
}

export const BridgeStatusInput = z.object({mac: Mac, body: z.string().min(1).max(64_000)});
export type BridgeStatusInput = z.infer<typeof BridgeStatusInput>;

export const BridgeFailedInput = z.object({
  mac: Mac,
  attempts: z.number().int().min(1).max(100),
  error: z.string().max(500),
  disabled: z.boolean().optional(),
});
export type BridgeFailedInput = z.infer<typeof BridgeFailedInput>;

export const IPV4 = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/;

export const BridgeHostInput = z.object({
  host: z.string().trim().regex(IPV4, 'Enter an IPv4 address like 192.168.1.50'),
});
export type BridgeHostInput = z.infer<typeof BridgeHostInput>;

export interface BridgePollInput {
  mac: string;
  requestId: string;
}

export const BridgePolledInput = z.object({
  requestId: z.string().uuid(),
  mac: Mac,
  body: z.string().min(1).max(64_000).optional(),
  error: z.string().max(500).optional(),
});
export type BridgePolledInput = z.infer<typeof BridgePolledInput>;

export const BridgeScannedInput = z.object({found: z.number().int().min(0), known: z.number().int().min(0)});
export type BridgeScannedInput = z.infer<typeof BridgeScannedInput>;

export const BridgeLogsInput = z.object({
  lines: z
    .array(z.object({at: z.string().datetime(), message: z.string().max(2000)}))
    .min(1)
    .max(500),
});
export type BridgeLogsInput = z.infer<typeof BridgeLogsInput>;

export const BridgeLogKind = z.enum(['crash', 'update', 'sync', 'discovery', 'connection', 'error', 'other']);
export type BridgeLogKind = z.infer<typeof BridgeLogKind>;

export const BRIDGE_LOG_PATTERNS: readonly {kind: Exclude<BridgeLogKind, 'other'>; pattern: string}[] = [
  {kind: 'update', pattern: 'rolled back| v[0-9]+ on .+ → |^Bridge updated to| firmware v[^ ]+ → v| is on v[0-9]'},
  {kind: 'crash', pattern: 'failed reads|; retry [0-9]+/[0-9]+ in|recovered at|exited with code'},
  {kind: 'sync', pattern: 'paused on the dashboard|resumed from the dashboard|^Sync requested|^Pausing Herpstat .+/RAWSTATUS disabled'},
  {
    kind: 'discovery',
    pattern: '^Found Herpstat| moved |^Scanning |^Scan requested|^Scan finished|^No Herpstats found|Herpstats? known$| → "|/RAWSTATUS disabled',
  },
  {kind: 'connection', pattern: '^Connected to|^Disconnected|^Connection error|^Bridge connection|authentication failed|token accepted'},
  {kind: 'error', pattern: 'failed|error|rejected|invalid|malformed'},
];

export const BRIDGE_LOG_LABEL: Record<BridgeLogKind, string> = {
  crash: 'Crash',
  update: 'Update',
  sync: 'Pause / Resume',
  discovery: 'Discovery',
  connection: 'Connection',
  error: 'Error',
  other: 'Other',
};

export const isBridgeLogKinds = (v: string): v is string => v.split(',').every(k => !k || BridgeLogKind.safeParse(k).success);
export const bridgeLogKinds = (v?: string) => (v ? v.split(',').filter(Boolean) : []) as BridgeLogKind[];

export const BridgeLogQuery = z.object({
  before: z.string().regex(/^\d+$/).optional(),
  kinds: z.string().max(200).refine(isBridgeLogKinds, 'Unknown event kind').optional(),
});
export type BridgeLogQuery = z.infer<typeof BridgeLogQuery>;

export interface BridgeLogLine {
  id: string;
  at: string;
  kind: BridgeLogKind;
  message: string;
}

export interface BridgeLogPage {
  items: BridgeLogLine[];
  before: string | null;
}

export interface LiveBridge extends Bridge {
  online: boolean;
}
