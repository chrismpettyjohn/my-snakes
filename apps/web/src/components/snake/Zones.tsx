import {Accordion} from '../../lib/ui';
import {LOG_STYLE} from '../../lib/art';
import {ago, day, since} from '../../lib/format';
import {Icon, ZONE_GLYPH} from '../../lib/icons';
import {For, Match, Show, Switch, type JSX} from 'solid-js';
import {ambientHealth, rangesFor, rate, zoneHealth} from './health';
import {ROLE_LABEL, SENSOR_ROLES, ambient, type LogEventType, type Snake, type SnakeStatus, type SensorRole, type Zone} from '@snake/shared';

const NBSP = ' ';

function ZoneCard(p: {role: SensorRole; z?: Zone; onOpen: () => void}) {
  const heat = p.role === 'bask' || p.role === 'rhp';
  const detail = () => {
    const z = p.z;
    if (!z) return 'Not linked';
    if (z.stale && z.at) return `Updated ${ago(z.at)}`;
    if (heat)
      return (
        [z.powerPct != null && `${Math.round(z.powerPct)}% power`, z.setpointF != null && `Set ${z.setpointF}°`].filter(Boolean).join(' · ') || NBSP
      );
    return z.humidity != null ? `${Math.round(z.humidity)}% humidity` : NBSP;
  };
  return (
    <button
      type="button"
      class={`zone ${p.role} ${p.z?.bad ? 'bad' : ''} ${p.z?.stale ? 'stale' : ''} ${p.z ? '' : 'empty'}`}
      onClick={p.onOpen}
      title={p.z?.at ? `Updated ${ago(p.z.at)}` : undefined}
    >
      <span class="zone-top">
        <span class="zone-ic">{ZONE_GLYPH[p.role]()}</span>
        <Show when={p.z?.tempF != null}>
          <span class="zone-v">
            {p.z!.tempF!.toFixed(1)}
            <small>°</small>
          </span>
        </Show>
      </span>
      <span class="zone-text">
        <span class="zone-l">{ROLE_LABEL[p.role]}</span>
        <span class="zone-sub">{detail()}</span>
      </span>
      <Show when={heat && p.z?.powerPct != null}>
        <span class="power">
          <span style={{width: `${Math.min(100, Math.max(0, p.z!.powerPct!))}%`}} />
        </span>
      </Show>
    </button>
  );
}

function ClimateCard(p: {s: SnakeStatus; snake?: Snake; onOpen: () => void}) {
  const amb = () => ambient(p.s.zones);
  const linked = () => amb().sides.length > 0;
  const stale = () => linked() && amb().sides.every(z => z.stale);
  const health = () => ambientHealth(amb().tempF, amb().humidity, rangesFor(p.snake, p.s.species));
  return (
    <button type="button" class={`zone climate ${health() ?? ''} ${stale() ? 'stale' : ''} ${linked() ? '' : 'empty'}`} onClick={p.onOpen}>
      <span class="zone-top">
        <span class="zone-ic">{ZONE_GLYPH.hot()}</span>
      </span>
      <span class="zone-text">
        <span class="zone-v">
          <Show when={amb().tempF != null} fallback="—">
            {amb().tempF!.toFixed(1)}
            <small>°</small>
          </Show>
        </span>
        <span class="zone-sub">{!linked() ? 'Not linked' : amb().humidity != null ? `${Math.round(amb().humidity!)}% humidity` : NBSP}</span>
      </span>
    </button>
  );
}

type LastLog = SnakeStatus['lastLog'];
const latest = (...xs: (string | undefined)[]) =>
  xs
    .filter((x): x is string => !!x)
    .sort()
    .at(-1);

const ACTIVITY: {label: string; style: LogEventType; at: (l: LastLog) => string | undefined; sub: (l: LastLog, at: string) => string}[] = [
  {
    label: 'Food',
    style: 'feeding',
    at: l => l.feeding,
    sub: (l, at) => (l.refused && l.refused > at ? `Rejected ${ago(l.refused)}` : day(at)),
  },
  {
    label: 'Waste',
    style: 'poop',
    at: l => latest(l.poop, l.urates),
    sub: (l, at) => `${at === l.poop ? 'Pooped' : 'Urates'} · ${day(at)}`,
  },
  {label: 'Cleanup', style: 'cleaning', at: l => l.cleaning, sub: (_, at) => day(at)},
];

function ActivityCard(p: {a: (typeof ACTIVITY)[number]; s: SnakeStatus; onOpen: () => void}) {
  const at = () => p.a.at(p.s.lastLog);
  const st = LOG_STYLE[p.a.style];
  return (
    <button
      type="button"
      class={`zone activity-tile ${at() ? '' : 'empty'}`}
      style={{'--c': st.color}}
      aria-haspopup="dialog"
      onClick={p.onOpen}
      title={at() ? new Date(at()!).toLocaleString() : undefined}
    >
      <span class="zone-top">
        <span class="zone-ic">{st.emoji}</span>
        <Show when={at()}>{t => <span class="zone-v">{since(t())}</span>}</Show>
      </span>
      <span class="zone-text">
        <span class="zone-l">{p.a.label}</span>
        <span class="zone-sub">{at() ? p.a.sub(p.s.lastLog, at()!) : 'Not logged'}</span>
      </span>
    </button>
  );
}

export type View = 'full' | 'compact' | 'mini' | 'activity';
export const VIEWS: {id: View; label: string; icon: () => JSX.Element}[] = [
  {id: 'full', label: 'Full', icon: Icon.rows},
  {id: 'compact', label: 'Compact', icon: Icon.grid},
  {id: 'mini', label: 'Mini', icon: Icon.dots},
  {id: 'activity', label: 'Activity', icon: Icon.clock},
];
export const isView = (v: string): v is View => VIEWS.some(x => x.id === v);

const COMPACT_ROLES: SensorRole[] = ['hot', 'cold'];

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
    <div class="zones">
      <Switch
        fallback={
          <For each={p.view === 'compact' ? COMPACT_ROLES : SENSOR_ROLES}>
            {r => <ZoneCard role={r} z={p.s.zones[r]} onOpen={() => p.onPick(r)} />}
          </For>
        }
      >
        <Match when={p.view === 'mini'}>
          <ClimateCard s={p.s} snake={p.snake} onOpen={open} />
        </Match>
        <Match when={p.view === 'activity'}>
          <For each={ACTIVITY}>{a => <ActivityCard a={a} s={p.s} onOpen={() => p.onActivity?.(a.label)} />}</For>
        </Match>
      </Switch>
    </div>
  );
}

function zoneDetail(role: SensorRole, z?: Zone) {
  if (!z) return 'Not linked';
  if (z.stale && z.at) return `Updated ${ago(z.at)}`;
  if (role === 'bask' || role === 'rhp')
    return [z.setpointF != null && `Set ${z.setpointF}°`, z.powerPct != null && `${Math.round(z.powerPct)}% power`].filter(Boolean).join(' · ');
  return z.humidity != null ? `${Math.round(z.humidity)}% humidity` : '';
}

export function ZoneList(p: {s: SnakeStatus; snake?: Snake; onPick: (role: SensorRole) => void}) {
  const ranges = () => rangesFor(p.snake, p.s.species);
  const amb = () => ambient(p.s.zones);
  const ambTone = () => ambientHealth(amb().tempF, null, ranges());
  return (
    <Accordion
      open
      label={
        <>
          <span class="grow">Zones</span>
          <Show when={amb().tempF != null}>
            <span class={`value tone-${ambTone() ?? 'none'}`} title="Ambient average">
              {amb().tempF!.toFixed(1)}°
            </span>
          </Show>
        </>
      }
    >
      <For each={SENSOR_ROLES}>
        {role => {
          const z = () => p.s.zones[role];
          const tone = () => zoneHealth(z(), ranges());
          const rhTone = () =>
            role === 'hot' || role === 'cold' ? rate(z()?.humidity ?? null, ranges().minHumidity, ranges().maxHumidity, 5) : null;
          return (
            <button type="button" class={`cell zone-row ${role} ${z() ? '' : 'empty'} ${z()?.stale ? 'stale' : ''}`} onClick={() => p.onPick(role)}>
              <span class="zone-ic">{ZONE_GLYPH[role]()}</span>
              <span class="grow">
                <span class="title">{ROLE_LABEL[role]}</span>
                <Show when={zoneDetail(role, z())}>
                  {d => <span class={`detail ${rhTone() === 'bad' || rhTone() === 'warn' ? `tone-${rhTone()}` : ''}`}>{d()}</span>}
                </Show>
              </span>
              <Show when={z()?.tempF != null}>
                <span class={`value tone-${tone() ?? 'none'}`}>{z()!.tempF!.toFixed(1)}°</span>
              </Show>
              {Icon.chevron()}
            </button>
          );
        }}
      </For>
    </Accordion>
  );
}
