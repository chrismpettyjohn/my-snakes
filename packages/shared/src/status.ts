import {z} from 'zod';
import type {SensorRole} from './device';
import type {LogEventType, SnakeAvatar} from './husbandry';

export type Metric = 'temp_f' | 'humidity' | 'power_pct' | 'setpoint_f';

export interface ReadingInput {
  channel: string;
  metric: Metric;
  value: number;
}

export interface Reading extends ReadingInput {
  deviceId: string;
  at: string;
}

export const MAX_HISTORY_HOURS = 24 * 365;
export const ReadingHistoryQuery = z.object({hours: z.coerce.number().int().min(1).max(MAX_HISTORY_HOURS).default(24)});
export type ReadingHistoryQuery = z.infer<typeof ReadingHistoryQuery>;

export interface HistoryPoint extends ReadingInput {
  at: string;
  min?: number;
  max?: number;
}

export interface Zone {
  role: SensorRole;
  tempF: number | null;
  humidity: number | null;
  powerPct: number | null;
  setpointF: number | null;
  at: string | null;
  stale: boolean;
  bad: boolean;
}

export type Zones = Partial<Record<SensorRole, Zone>>;

export interface SnakeWeight {
  grams: number;
  at: string;
}

export interface SnakeStatus {
  id: string;
  name: string;
  species: string | null;
  photo: string | null;
  avatar: SnakeAvatar | null;
  hatchDate: string | null;
  weight: SnakeWeight | null;
  zones: Zones;
  readings: (Reading & {deviceName: string; channelLabel: string | null; role: SensorRole | null; stale: boolean})[];
  alerts: string[];
  lastLog: Partial<Record<LogEventType, string>>;
}

export function openOffer({offered, ate, refused}: SnakeStatus['lastLog']): string | null {
  if (!offered || (ate && ate >= offered) || (refused && refused >= offered)) return null;
  return offered;
}

export function uneatenOffer({offered, ate, refused}: SnakeStatus['lastLog']): string | null {
  const last = [offered, refused].reduce((a, b) => (b && (!a || b > a) ? b : a), undefined);
  return last && !(ate && ate >= last) ? last : null;
}

export function average(xs: (number | null | undefined)[]): number | null {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
}

export function ambient(zones: Zones) {
  const sides = [zones.hot, zones.cold].filter((z): z is Zone => !!z);
  const fresh = sides.filter(z => !z.stale);
  const from = fresh.length ? fresh : sides;
  return {sides, stale: sides.length > 0 && !fresh.length, tempF: average(from.map(z => z.tempF)), humidity: average(from.map(z => z.humidity))};
}

export const CLIMATE_RANGES = ['24H', '7D', '30D', '90D'] as const;
export type ClimateRange = (typeof CLIMATE_RANGES)[number];
export const CLIMATE_WINDOW: Record<ClimateRange, {hours: number; bucketMinutes: number}> = {
  '24H': {hours: 24, bucketMinutes: 10},
  '7D': {hours: 24 * 7, bucketMinutes: 60},
  '30D': {hours: 24 * 30, bucketMinutes: 4 * 60},
  '90D': {hours: 24 * 90, bucketMinutes: 12 * 60},
};
export const ClimateQuery = z.object({range: z.enum(CLIMATE_RANGES).default('24H')});
export type ClimateQuery = z.infer<typeof ClimateQuery>;

export type ClimateMetric = Metric;
export const CLIMATE_METRICS: readonly ClimateMetric[] = ['temp_f', 'humidity', 'setpoint_f', 'power_pct'];

export interface ClimatePoint {
  at: string;
  avg: number;
  min: number;
  max: number;
}

export interface ClimateSeries {
  role: SensorRole;
  metric: ClimateMetric;
  points: ClimatePoint[];
}

export interface SnakeClimate {
  range: ClimateRange;
  bucketMinutes: number;
  series: ClimateSeries[];
}
