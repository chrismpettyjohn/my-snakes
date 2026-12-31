import {alias} from 'drizzle-orm/pg-core';
import {DB, type Db} from '../db/db.module';
import {Inject, Injectable} from '@nestjs/common';
import {ReadingService} from '../reading/reading.service';
import {and, desc, eq, gt, inArray, max, min} from 'drizzle-orm';
import {snakeSensors, snakeLogs, snakes, devices} from '../db/schema';
import {gapText, heaterText, placeName, quietText, sideProblem, type Feeling} from './alert.text';
import {levelsFor, type Levels, type Metric, type SensorRole, type SnakeStatus, type Zone, type Zones} from '@snake/shared';

const STALE_MS = 15 * 60_000;
const SETPOINT_DRIFT_F = 5;

type StatusReading = SnakeStatus['readings'][number];

export function guessRole(label: string | null, kind: string): SensorRole | null {
  const l = (label ?? '').toLowerCase();
  if (kind === 'herpstat') return /rhp|panel|belly/.test(l) ? 'rhp' : /bask|bulb|lamp|spot/.test(l) ? 'bask' : null;
  return /cold|cool/.test(l) ? 'cold' : /warm|hot/.test(l) ? 'hot' : null;
}

const ZONE_FIELD: Record<Metric, keyof Pick<Zone, 'tempF' | 'humidity' | 'powerPct' | 'setpointF'>> = {
  temp_f: 'tempF',
  humidity: 'humidity',
  power_pct: 'powerPct',
  setpoint_f: 'setpointF',
};

const emptyZone = (role: SensorRole): Zone => ({
  role,
  tempF: null,
  humidity: null,
  powerPct: null,
  setpointF: null,
  at: null,
  stale: false,
  bad: false,
});

function toZones(readings: StatusReading[], linkedRoles: SensorRole[]): Zones {
  const zones: Zones = {};
  for (const r of readings) {
    if (!r.role) continue;
    const z = (zones[r.role] ??= emptyZone(r.role));
    z[ZONE_FIELD[r.metric]] = r.value;
    if (!z.at || r.at > z.at) z.at = r.at;
    z.stale ||= r.stale;
  }
  for (const role of linkedRoles) zones[role] ??= {...emptyZone(role), stale: true};
  return zones;
}

type SnakeAlert = {key: string; text: string; holdMs: number | null; feeling?: Feeling};

const HOLD_AMBIENT_MS = 10 * 60_000;
const HOLD_SENSOR_MS = 30 * 60_000;

const alert = (key: string, text: string, holdMs: number | null = null): SnakeAlert => ({key, text, holdMs});

const isSide = (role: SensorRole) => role === 'hot' || role === 'cold';

function staleZoneAlert(z: Zone, readings: StatusReading[], paused: Set<string>, now: number): SnakeAlert | null {
  if (!z.stale) return null;
  const key = `stale:${z.role}`;
  if (!z.at) return readings.length ? alert(key, quietText(z.role, '24+ hours')) : null;
  const unexpected = isSide(z.role) && readings.some(r => r.role === z.role && r.stale && !paused.has(r.deviceId));
  return alert(key, quietText(z.role, gapText(now - Date.parse(z.at))), unexpected ? HOLD_SENSOR_MS : null);
}

function heaterAlert(z: Zone): SnakeAlert | null {
  if (isSide(z.role) || z.setpointF == null) return null;
  if (z.tempF == null) return z.stale ? null : alert(`probe:${z.role}`, `${placeName(z.role)} isn't sending a temperature. Check its probe.`);
  if (Math.abs(z.tempF - z.setpointF) <= SETPOINT_DRIFT_F) return null;
  return alert(`drift:${z.role}`, heaterText(z.role, z.tempF, z.setpointF));
}

function sideAlert(z: Zone, levels: Levels): SnakeAlert | null {
  if (!isSide(z.role) || z.stale) return null;
  const problem = sideProblem(z, levels);
  return problem && {key: `temp:${z.role}:${problem.feeling}`, holdMs: HOLD_AMBIENT_MS, ...problem};
}

type AlertInput = {levels: Levels; zones: Zones; readings: StatusReading[]; linked: boolean; paused: Set<string>; now: number};

function alertsFor({levels, zones, readings, linked, paused, now}: AlertInput): SnakeAlert[] {
  const all = Object.values(zones);
  const sides = all.flatMap(z => {
    const found = sideAlert(z, levels);
    z.bad ||= !!found;
    return found ?? [];
  });
  const others = all.flatMap(z => {
    const heater = heaterAlert(z);
    z.bad ||= !!heater;
    return [staleZoneAlert(z, readings, paused, now), heater].filter(a => a !== null);
  });
  const alerts = [...sides, ...others];

  for (const r of readings) {
    if (r.role || !r.stale) continue;
    alerts.push(alert(`stale:${r.deviceId}:${r.channel}`, `${r.channelLabel ?? `${r.deviceName} ${r.channel}`} hasn't sent a reading recently.`));
  }
  if (linked && !readings.length) alerts.push(alert('silent', 'No sensors have sent a reading in over 24 hours.'));
  return [...new Map(alerts.map(x => [x.text, x])).values()];
}

@Injectable()
export class StatusService {
  constructor(
    @Inject(DB) private db: Db,
    private reading: ReadingService,
  ) {}

  async forHome(homeId: string): Promise<SnakeStatus[]> {
    return (await this.withAlerts(homeId)).map(({status}) => status);
  }

  async withAlerts(homeId: string): Promise<{status: SnakeStatus; alerts: SnakeAlert[]}[]> {
    const rows = await this.db.select().from(snakes).where(eq(snakes.homeId, homeId)).orderBy(snakes.position, snakes.name);
    if (!rows.length) return [];
    const snakeIds = rows.map(snake => snake.id);

    const links = await this.db
      .select({
        l: snakeSensors,
        deviceName: devices.name,
        kind: devices.kind,
        labels: devices.channelLabels,
        errors: devices.channelErrors,
        pausedAt: devices.syncPausedAt,
      })
      .from(snakeSensors)
      .innerJoin(devices, eq(devices.id, snakeSensors.deviceId))
      .where(inArray(snakeSensors.snakeId, snakeIds));

    const poops = alias(snakeLogs, 'poops');
    const lastPoop = this.db
      .select({at: max(poops.at)})
      .from(poops)
      .where(and(eq(poops.snakeId, snakeLogs.snakeId), eq(poops.type, 'poop')));

    const [latest, lastLogs, meals] = await Promise.all([
      this.reading.latest([...new Set(links.map(x => x.l.deviceId))]),
      this.db
        .selectDistinctOn([snakeLogs.snakeId, snakeLogs.type], {
          snakeId: snakeLogs.snakeId,
          type: snakeLogs.type,
          at: snakeLogs.at,
          value: snakeLogs.value,
        })
        .from(snakeLogs)
        .where(inArray(snakeLogs.snakeId, snakeIds))
        .orderBy(snakeLogs.snakeId, snakeLogs.type, desc(snakeLogs.at)),
      this.db
        .select({snakeId: snakeLogs.snakeId, at: min(snakeLogs.at)})
        .from(snakeLogs)
        .where(and(inArray(snakeLogs.snakeId, snakeIds), eq(snakeLogs.type, 'ate'), gt(snakeLogs.at, lastPoop)))
        .groupBy(snakeLogs.snakeId),
    ]);

    const now = Date.now();
    const fresh = (at: Date) => now - at.getTime() <= STALE_MS;
    return rows.map(snake => {
      const mine = links.filter(x => x.l.snakeId === snake.id);
      const live = new Set(latest.filter(r => fresh(r.at)).map(r => `${r.deviceId}:${r.channel}`));
      const readings = latest.flatMap((r): StatusReading[] => {
        if (!fresh(r.at) && live.has(`${r.deviceId}:${r.channel}`)) return [];
        const link = mine.find(m => m.l.deviceId === r.deviceId && m.l.channel === r.channel);
        if (!link) return [];
        const channelLabel = link.labels?.[r.channel] ?? null;
        return [
          {
            deviceId: r.deviceId,
            channel: r.channel,
            metric: r.metric,
            value: r.value,
            at: r.at.toISOString(),
            deviceName: link.deviceName,
            channelLabel,
            role: link.l.role ?? guessRole(channelLabel, link.kind),
            stale: !fresh(r.at),
          },
        ];
      });
      const roles = mine.map(m => m.l.role ?? guessRole(m.labels?.[m.l.channel] ?? null, m.kind)).filter(r => r !== null);
      const zones = toZones(readings, roles);
      const paused = new Set(mine.filter(m => m.pausedAt).map(m => m.l.deviceId));
      const faults = mine.flatMap(({l, labels, errors}): SnakeAlert[] => {
        const fault = live.has(`${l.deviceId}:${l.channel}`) && errors?.[l.channel];
        if (!fault) return [];
        const name = l.role ? placeName(l.role) : (labels?.[l.channel] ?? l.channel);
        return [alert(`fault:${l.deviceId}:${l.channel}`, `${name} has a problem: its Herpstat reports “${fault}”.`)];
      });
      const alerts = [...alertsFor({levels: levelsFor(snake, snake.species), zones, readings, linked: mine.length > 0, paused, now}), ...faults];

      const lastLog: SnakeStatus['lastLog'] = {};
      for (const l of lastLogs) if (l.snakeId === snake.id) lastLog[l.type] = l.at.toISOString();

      const weighIn = lastLogs.find(l => l.snakeId === snake.id && l.type === 'weight');
      const weight = weighIn?.value != null ? {grams: weighIn.value, at: weighIn.at.toISOString()} : null;

      const status: SnakeStatus = {
        id: snake.id,
        name: snake.name,
        species: snake.species,
        photo: snake.photo,
        avatar: snake.avatar,
        hatchDate: snake.hatchDate,
        weight,
        zones,
        readings,
        alerts: alerts.map(x => x.text),
        lastLog,
        fedSincePoop: meals.find(m => m.snakeId === snake.id)?.at?.toISOString() ?? null,
      };
      return {status, alerts};
    });
  }
}
