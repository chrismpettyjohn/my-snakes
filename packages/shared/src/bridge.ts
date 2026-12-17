import {z} from 'zod';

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

export const BridgeHerpstatsInput = z.object({herpstats: Herpstats});
export type BridgeHerpstatsInput = z.infer<typeof BridgeHerpstatsInput>;

export interface BridgeHerpstatsResult {
  herpstats: {mac: string; name: string; paused: boolean}[];
}

export const BridgeStatusInput = z.object({mac: Mac, body: z.string().min(1).max(64_000)});
export type BridgeStatusInput = z.infer<typeof BridgeStatusInput>;

export const BridgeFailedInput = z.object({mac: Mac, attempts: z.number().int().min(1).max(100), error: z.string().max(500)});
export type BridgeFailedInput = z.infer<typeof BridgeFailedInput>;

export const BridgeLogsInput = z.object({
  lines: z
    .array(z.object({at: z.string().datetime(), message: z.string().max(2000)}))
    .min(1)
    .max(500),
});
export type BridgeLogsInput = z.infer<typeof BridgeLogsInput>;

export interface BridgeLogLine {
  id: string;
  at: string;
  message: string;
}

export interface BridgeLogPage {
  items: BridgeLogLine[];
  before: string | null;
}

export type {Bridge, CreatedBridge} from '@ex-operato/api-kit/contracts';
