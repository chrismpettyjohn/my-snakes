import {guessRole} from './status.service';
import {DB, type Db} from '../db/db.module';
import {Inject, Injectable} from '@nestjs/common';
import {and, eq, gt, inArray, sql, type AnyColumn} from 'drizzle-orm';
import {devices, readings, readings5m, snakeSensors} from '../db/schema';
import {
  CLIMATE_METRICS,
  CLIMATE_WINDOW,
  type ClimateMetric,
  type ClimateRange,
  type ClimateSeries,
  type SensorRole,
  type SnakeClimate,
} from '@snake/shared';

const RAW_MAX_HOURS = 24;

interface Bucket {
  deviceId: string;
  channel: string;
  metric: string;
  at: Date | string;
  avg: number;
  min: number;
  max: number;
}

@Injectable()
export class ClimateService {
  constructor(@Inject(DB) private db: Db) {}

  async forSnake(snakeId: string, range: ClimateRange): Promise<SnakeClimate> {
    const {hours, bucketMinutes} = CLIMATE_WINDOW[range];
    const links = await this.db
      .select({
        deviceId: snakeSensors.deviceId,
        channel: snakeSensors.channel,
        role: snakeSensors.role,
        kind: devices.kind,
        labels: devices.channelLabels,
      })
      .from(snakeSensors)
      .innerJoin(devices, eq(devices.id, snakeSensors.deviceId))
      .where(eq(snakeSensors.snakeId, snakeId));

    const roleOf = new Map<string, SensorRole>();
    for (const l of links) {
      const role = l.role ?? guessRole(l.labels?.[l.channel] ?? null, l.kind);
      if (role) roleOf.set(`${l.deviceId}|${l.channel}`, role);
    }
    if (!roleOf.size) return {range, bucketMinutes, series: []};

    const rows = await this.buckets([...new Set(links.map(l => l.deviceId))], hours, bucketMinutes);

    const series = new Map<string, ClimateSeries>();
    const acc = new Map<string, {at: string; sum: number; n: number; min: number; max: number}>();
    for (const r of rows) {
      const role = roleOf.get(`${r.deviceId}|${r.channel}`);
      if (!role) continue;
      const metric = r.metric as ClimateMetric;
      const sKey = `${role}|${metric}`;
      if (!series.has(sKey)) series.set(sKey, {role, metric, points: []});
      const at = new Date(r.at).toISOString();
      const k = `${sKey}|${at}`;
      const a = acc.get(k);
      if (a) {
        a.sum += r.avg;
        a.n++;
        a.min = Math.min(a.min, r.min);
        a.max = Math.max(a.max, r.max);
      } else acc.set(k, {at, sum: r.avg, n: 1, min: r.min, max: r.max});
    }
    for (const [k, a] of acc) {
      const s = series.get(k.slice(0, k.lastIndexOf('|')))!;
      s.points.push({at: a.at, avg: a.sum / a.n, min: a.min, max: a.max});
    }
    for (const s of series.values()) s.points.sort((x, y) => (x.at < y.at ? -1 : 1));
    return {range, bucketMinutes, series: [...series.values()]};
  }

  private buckets(deviceIds: string[], hours: number, bucketMinutes: number): Promise<Bucket[]> {
    const since = sql`now() - make_interval(hours => ${hours})`;
    const bucket = (col: AnyColumn) => sql<Date>`time_bucket(interval '${sql.raw(String(bucketMinutes))} minutes', ${col})`;
    if (hours <= RAW_MAX_HOURS) {
      const at = bucket(readings.at);
      return this.db
        .select({
          deviceId: readings.deviceId,
          channel: readings.channel,
          metric: readings.metric,
          at,
          avg: sql<number>`avg(${readings.value})`.mapWith(Number),
          min: sql<number>`min(${readings.value})`.mapWith(Number),
          max: sql<number>`max(${readings.value})`.mapWith(Number),
        })
        .from(readings)
        .where(and(inArray(readings.deviceId, deviceIds), inArray(readings.metric, [...CLIMATE_METRICS]), gt(readings.at, since)))
        .groupBy(readings.deviceId, readings.channel, readings.metric, at);
    }
    const at = bucket(readings5m.bucket);
    return this.db
      .select({
        deviceId: readings5m.deviceId,
        channel: readings5m.channel,
        metric: readings5m.metric,
        at,
        avg: sql<number>`avg(${readings5m.avg})`.mapWith(Number),
        min: sql<number>`min(${readings5m.min})`.mapWith(Number),
        max: sql<number>`max(${readings5m.max})`.mapWith(Number),
      })
      .from(readings5m)
      .where(and(inArray(readings5m.deviceId, deviceIds), inArray(readings5m.metric, [...CLIMATE_METRICS]), gt(readings5m.bucket, since)))
      .groupBy(readings5m.deviceId, readings5m.channel, readings5m.metric, at);
  }
}
