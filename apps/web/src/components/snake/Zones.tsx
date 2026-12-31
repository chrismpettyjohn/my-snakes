import type {ReactNode} from 'react';
import {LOG_STYLE} from '../../lib/art';
import {Icon, ZONE_GLYPH} from '../../lib/icons';
import {ambientHealth, rate, zoneHealth, type Health} from './health';
import {ago, day, dueShort, planFor, since, daysSince} from '../../lib/format';
import {Accordion, Cell, Stat, StatGrid, type StatState} from '@ex-operato/design-kit';
import {
  ROLE_LABEL,
  SENSOR_ROLES,
  ambient,
  uneatenOffer,
  openOffer,
  type LogEventType,
  type Snake,
  type SnakeStatus,
  type SensorRole,
  type Zone,
  levelsFor,
} from '@snake/shared';

const NBSP = ' ';

const ZONE_COLOR = (role: SensorRole) => `var(--zone-${role})`;
const STAT_STATE = (z?: Zone): StatState | undefined => (!z ? 'empty' : z.bad ? 'alert' : z.stale ? 'stale' : undefined);

function ZoneCard(p: {role: SensorRole; z?: Zone; onOpen: () => void}) {
  const heat = p.role === 'bask' || p.role === 'rhp';
  const detail = (() => {
    const z = p.z;
    if (!z) return 'Not linked';
    if (z.stale) return z.at ? `Updated ${ago(z.at)}` : 'No data in 24h';
    if (heat)
      return (
        [z.powerPct != null && `${Math.round(z.powerPct)}% power`, z.setpointF != null && `Set ${z.setpointF}°`].filter(Boolean).join(' · ') || NBSP
      );
    return z.humidity != null ? `${Math.round(z.humidity)}% humidity` : NBSP;
  })();
  return (
    <Stat
      icon={ZONE_GLYPH[p.role]()}
      color={ZONE_COLOR(p.role)}
      value={p.z?.tempF != null ? p.z.tempF.toFixed(1) : undefined}
      unit="°"
      label={ROLE_LABEL[p.role]}
      sub={detail}
      progress={heat && p.z?.powerPct != null ? p.z.powerPct / 100 : undefined}
      state={STAT_STATE(p.z)}
      onClick={p.onOpen}
    />
  );
}

function ClimateCard(p: {s: SnakeStatus; snake?: Snake; onOpen: () => void}) {
  const amb = ambient(p.s.zones);
  const linked = amb.sides.length > 0;
  const stale = amb.stale;
  const alert = p.s.alerts[0];
  const more = p.s.alerts.length - 1;
  const health = alert ? 'bad' : stale ? null : ambientHealth(amb.tempF, amb.humidity, levelsFor(p.snake, p.s.species));
  return (
    <Stat
      className="climate-stat"
      icon={ZONE_GLYPH.hot()}
      color={health ? undefined : 'linear-gradient(135deg, var(--zone-hot), var(--zone-cold))'}
      tone={health ?? undefined}
      value={amb.tempF != null ? amb.tempF.toFixed(1) : '—'}
      unit={amb.tempF != null ? '°' : undefined}
      label="Ambient"
      sub={
        alert
          ? `${alert}${more ? ` (+${more} more)` : ''}`
          : !linked
            ? 'Not linked'
            : amb.humidity != null
              ? `${Math.round(amb.humidity)}% humidity`
              : NBSP
      }
      state={alert ? undefined : !linked ? 'empty' : stale ? 'stale' : undefined}
      onClick={p.onOpen}
    />
  );
}

type LastLog = SnakeStatus['lastLog'];
const latest = (...xs: (string | undefined)[]) =>
  xs
    .filter((x): x is string => !!x)
    .sort()
    .at(-1);

type ActivityStat = {
  label: string;
  group: string;
  style: LogEventType;
  everyDays?: number;
  at: (l: LastLog) => string | undefined;
  sub: (l: LastLog, at: string) => string;
};

const ACTIVITY: ActivityStat[] = [
  {label: 'Food', group: 'Food', style: 'ate', at: l => l.ate, sub: (_, at) => day(at)},
  {
    label: 'Waste',
    group: 'Waste',
    style: 'poop',
    at: l => latest(l.poop, l.urates),
    sub: (l, at) => `${LOG_STYLE[at === l.poop ? 'poop' : 'urates'].label} · ${day(at)}`,
  },
  {label: LOG_STYLE.water.label, group: 'Cleanup', style: 'water', everyDays: 7, at: l => l.water, sub: (_, at) => day(at)},
  {label: LOG_STYLE.cleaning.label, group: 'Cleanup', style: 'cleaning', everyDays: 14, at: l => l.cleaning, sub: (_, at) => day(at)},
];

function dueIn(a: ActivityStat, s: SnakeStatus, at?: string) {
  if (a.style === 'ate') return planFor(s)?.schedule?.dueInDays;
  return a.everyDays && at ? a.everyDays - daysSince(at) : undefined;
}

function dueTone(a: ActivityStat, s: SnakeStatus, due: number | null | undefined) {
  if (due == null) return undefined;
  if (a.style === 'ate') return due < 0 && !openOffer(s.lastLog) ? 'warn' : undefined;
  return due < 0 ? 'bad' : due <= 1 ? 'warn' : undefined;
}

function ActivityCard(p: {a: ActivityStat; s: SnakeStatus; onOpen: () => void}) {
  const at = p.a.at(p.s.lastLog);
  const st = LOG_STYLE[p.a.style];
  const offered = p.a.style === 'ate' ? uneatenOffer(p.s.lastLog) : null;
  const due = dueIn(p.a, p.s, at);
  const tone = dueTone(p.a, p.s, due);
  const tried = offered && `Tried ${ago(offered)}`;
  const sub =
    tone && due != null ? (
      <>
        <span className="due">{dueShort(due)}</span>
        {tried && <span className="tried">{tried}</span>}
      </>
    ) : (
      tried || (due != null ? dueShort(due) : at ? p.a.sub(p.s.lastLog, at) : 'Not logged')
    );
  return (
    <Stat
      className="activity-stat"
      icon={st.icon()}
      color={tone ? undefined : st.color}
      tone={tone}
      value={at ? since(at) : undefined}
      label={p.a.label}
      sub={sub}
      state={at || offered ? undefined : 'empty'}
      onClick={p.onOpen}
    />
  );
}

export type View = 'full' | 'compact' | 'mini' | 'activity';
export const VIEWS: {id: View; label: string; icon: () => ReactNode}[] = [
  {id: 'full', label: 'Full', icon: Icon.rows},
  {id: 'compact', label: 'Compact', icon: Icon.grid},
  {id: 'mini', label: 'Mini', icon: Icon.dots},
  {id: 'activity', label: 'Activity', icon: Icon.clock},
];
export const isView = (v: string): v is View => VIEWS.some(x => x.id === v);

const COMPACT_ROLES: SensorRole[] = ['hot', 'cold'];
const COLUMNS: Record<View, number> = {full: 4, compact: 2, mini: 1, activity: 2};

export function Zones(p: {
  s: SnakeStatus;
  snake?: Snake;
  view?: View;
  onPick: (role: SensorRole) => void;
  onOpen?: () => void;
  onActivity?: (group: string) => void;
}) {
  const open = () => p.onOpen?.();
  return (
    <StatGrid className="zones" columns={COLUMNS[p.view ?? 'full']}>
      {p.view === 'mini' ? (
        <ClimateCard s={p.s} snake={p.snake} onOpen={open} />
      ) : p.view === 'activity' ? (
        ACTIVITY.map(a => <ActivityCard key={a.label} a={a} s={p.s} onOpen={() => p.onActivity?.(a.group)} />)
      ) : (
        (p.view === 'compact' ? COMPACT_ROLES : SENSOR_ROLES).map(r => <ZoneCard key={r} role={r} z={p.s.zones[r]} onOpen={() => p.onPick(r)} />)
      )}
    </StatGrid>
  );
}

const toneClass = (h: Health | null) => (h ? `dk-tone-${h}` : undefined);

function zoneDetail(role: SensorRole, z?: Zone) {
  if (!z) return 'Not linked';
  if (z.stale) return z.at ? `Updated ${ago(z.at)}` : 'No data in 24h';
  if (role === 'bask' || role === 'rhp')
    return [z.setpointF != null && `Set ${z.setpointF}°`, z.powerPct != null && `${Math.round(z.powerPct)}% power`].filter(Boolean).join(' · ');
  return z.humidity != null ? `${Math.round(z.humidity)}% humidity` : '';
}

export function ZoneList(p: {s: SnakeStatus; snake?: Snake; onPick: (role: SensorRole) => void}) {
  const ranges = levelsFor(p.snake, p.s.species);
  const amb = ambient(p.s.zones);
  const ambTone = amb.stale ? null : ambientHealth(amb.tempF, null, ranges);
  return (
    <Accordion
      open
      label="Zones"
      value={
        amb.tempF != null && (
          <span className={toneClass(ambTone)} title="Ambient average">
            {amb.tempF.toFixed(1)}°
          </span>
        )
      }
    >
      {SENSOR_ROLES.map(role => {
        const z = p.s.zones[role];
        const tone = zoneHealth(z, ranges);
        const rhTone = role === 'hot' || role === 'cold' ? rate(z?.humidity ?? null, ranges.minHumidity, ranges.maxHumidity, 5) : null;
        const d = zoneDetail(role, z);
        return (
          <Cell
            key={role}
            className={`zone-row ${role} ${z ? '' : 'empty'} ${z?.stale ? 'stale' : ''}`}
            onClick={() => p.onPick(role)}
            lead={<span className="zone-ic">{ZONE_GLYPH[role]()}</span>}
            title={ROLE_LABEL[role]}
            detail={d && <span className={rhTone === 'bad' || rhTone === 'warn' ? toneClass(rhTone) : undefined}>{d}</span>}
            value={z?.tempF != null && <span className={toneClass(tone)}>{z.tempF.toFixed(1)}°</span>}
            chevron
          />
        );
      })}
    </Accordion>
  );
}
