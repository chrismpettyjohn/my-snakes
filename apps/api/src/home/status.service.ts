import {DB, type Db} from '../db/db.module';
import {desc, eq, inArray} from 'drizzle-orm';
import {Inject, Injectable} from '@nestjs/common';
import {ReadingService} from '../reading/reading.service';
import {snakeSensors, snakeLogs, snakes, devices} from '../db/schema';
import {ROLE_LABEL, ambient, levelsFor, type Levels, type Metric, type SensorRole, type SnakeStatus, type Zone, type Zones} from '@snake/shared';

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

const gapText = (ms: number) => {
  const min = Math.round(ms / 60_000);
  return min < 120 ? `${min} min` : `${Math.round(min / 60)} hours`;
};

type SnakeAlert = {key: string; text: string; holdMs: number | null};

const HOLD_FAULT_MS = 2 * 60_000;
const HOLD_AMBIENT_MS = 10 * 60_000;
const HOLD_SENSOR_MS = 30 * 60_000;

const alert = (key: string, text: string, holdMs: number | null): SnakeAlert => ({key, text, holdMs});

function staleZoneAlert(z: Zone, readings: StatusReading[], paused: Set<string>, now: number): SnakeAlert | null {
  if (!z.stale) return null;
  const key = `stale:${z.role}`;
  const label = ROLE_LABEL[z.role];
  if (!z.at) return readings.length ? alert(key, `${label}: no data in the last 24h`, null) : null;
  const unexpected = readings.some(r => r.role === z.role && r.stale && !paused.has(r.deviceId));
  return alert(key, `${label}: no data for ${gapText(now - Date.parse(z.at))}`, unexpected ? HOLD_SENSOR_MS : null);
}

function heaterAlert(z: Zone): SnakeAlert | null {
  if (z.role === 'hot' || z.role === 'cold' || z.setpointF == null) return null;
  const label = ROLE_LABEL[z.role];
  if (z.tempF == null) return z.stale ? null : alert(`probe:${z.role}`, `${label}: no temperature reading, check the probe`, HOLD_FAULT_MS);
  if (Math.abs(z.tempF - z.setpointF) <= SETPOINT_DRIFT_F) return null;
  return alert(`drift:${z.role}`, `${label}: ${z.tempF.toFixed(1)}°F, set to ${z.setpointF}°F`, z.stale ? null : HOLD_SENSOR_MS);
}

function ambientTempAlerts(temp: number, {minTempF, maxTempF}: Levels): SnakeAlert[] {
  const alerts: SnakeAlert[] = [];
  const average = `Ambient: ${temp.toFixed(1)}°F avg`;
  if (minTempF != null && temp < minTempF) alerts.push(alert('temp:low', `${average} below ${minTempF}°F`, HOLD_AMBIENT_MS));
  if (maxTempF != null && temp > maxTempF) alerts.push(alert('temp:high', `${average} above ${maxTempF}°F`, HOLD_AMBIENT_MS));
  return alerts;
}

function ambientHumidityAlerts(humidity: number, {minHumidity, maxHumidity}: Levels): SnakeAlert[] {
  const alerts: SnakeAlert[] = [];
  const average = `Ambient: ${Math.round(humidity)}% RH avg`;
  if (minHumidity != null && humidity < minHumidity) alerts.push(alert('humidity:low', `${average} below ${minHumidity}%`, HOLD_AMBIENT_MS));
  if (maxHumidity != null && humidity > maxHumidity) alerts.push(alert('humidity:high', `${average} above ${maxHumidity}%`, HOLD_AMBIENT_MS));
  return alerts;
}

type AlertInput = {levels: Levels; zones: Zones; readings: StatusReading[]; linked: boolean; paused: Set<string>; now: number};

function alertsFor({levels, zones, readings, linked, paused, now}: AlertInput): SnakeAlert[] {
  const alerts: SnakeAlert[] = [];
  for (const z of Object.values(zones)) {
    const stale = staleZoneAlert(z, readings, paused, now);
    if (stale) alerts.push(stale);
    const heater = heaterAlert(z);
    if (!heater) continue;
    z.bad = true;
    alerts.push(heater);
  }

  const {sides, stale, tempF, humidity} = ambient(zones);
  if (tempF != null && !stale) {
    const outOfRange = ambientTempAlerts(tempF, levels);
    alerts.push(...outOfRange);
    if (outOfRange.length) for (const z of sides) z.bad ||= !z.stale;
  }
  if (humidity != null && !stale) alerts.push(...ambientHumidityAlerts(humidity, levels));

  for (const r of readings) {
    if (r.role || !r.stale) continue;
    alerts.push(alert(`stale:${r.deviceId}:${r.channel}`, `${r.channelLabel ?? `${r.deviceName} ${r.channel}`}: no recent data`, null));
  }
  if (linked && !readings.length) alerts.push(alert('silent', 'No sensor data in the last 24h', null));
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

    const [latest, lastLogs] = await Promise.all([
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
        const name = l.role ? ROLE_LABEL[l.role] : (labels?.[l.channel] ?? l.channel);
        return [{key: `fault:${l.deviceId}:${l.channel}`, text: `${name}: Herpstat reports “${fault}”`, holdMs: HOLD_FAULT_MS}];
      });
      const alerts = [...faults, ...alertsFor({levels: levelsFor(snake, snake.species), zones, readings, linked: mine.length > 0, paused, now})];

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
      };
      return {status, alerts};
    });
  }
}
