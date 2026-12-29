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
  metric: ClimateMetric;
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
    const totals = new Map<string, {seriesKey: string; at: string; sum: number; count: number; min: number; max: number}>();
    for (const r of rows) {
      const role = roleOf.get(`${r.deviceId}|${r.channel}`);
      if (!role) continue;
      const {metric} = r;
      const seriesKey = `${role}|${metric}`;
      if (!series.has(seriesKey)) series.set(seriesKey, {role, metric, points: []});
      const at = new Date(r.at).toISOString();
      const pointKey = `${seriesKey}|${at}`;
      const total = totals.get(pointKey);
      if (total) {
        total.sum += r.avg;
        total.count++;
        total.min = Math.min(total.min, r.min);
        total.max = Math.max(total.max, r.max);
      } else totals.set(pointKey, {seriesKey, at, sum: r.avg, count: 1, min: r.min, max: r.max});
    }
    for (const {seriesKey, at, sum, count, min, max} of totals.values()) {
      series.get(seriesKey)!.points.push({at, avg: sum / count, min, max});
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
