import {api} from '../../lib/api';
import {rangesFor} from './health';
import {useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';
import {Accordion, AccordionGroup, cx, ListSection, Segmented, useResource, useStoredState} from '@ex-operato/design-kit';
import {
  CLIMATE_RANGES,
  CLIMATE_WINDOW,
  ROLE_LABEL,
  SENSOR_ROLES,
  type ClimateMetric,
  type ClimatePoint,
  type ClimateRange,
  type SensorRole,
  type Snake,
  type SnakeClimate,
} from '@snake/shared';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const H = 100;
const M = {top: 6, right: 10, bottom: 18, left: 34};
const AMBIENT: SensorRole[] = ['hot', 'cold'];
const DEFAULT_OPEN = 'temp';
const isRange = (v: string): v is ClimateRange => (CLIMATE_RANGES as readonly string[]).includes(v);

interface Pt {
  t: number;
  p: ClimatePoint;
}

interface Line {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: Pt[];
}

type Stat = 'lo' | 'now' | 'avg' | 'hi';
const STATS: {key: Stat; label: string}[] = [
  {key: 'lo', label: 'Low'},
  {key: 'now', label: 'Current'},
  {key: 'avg', label: 'Avg'},
  {key: 'hi', label: 'High'},
];
const statColor = (k: Stat) => `var(--stat-${k})`;

interface Band {
  lo?: number | null;
  hi?: number | null;
}

function niceTicks(lo: number, hi: number, target = 3) {
  const raw = (hi - lo) / target;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) ?? 10 * mag;
  const ticks: number[] = [];
  for (let v = Math.floor(lo / step) * step; v <= hi + 1e-9; v += step) if (v >= lo - 1e-9) ticks.push(+v.toFixed(6));
  return ticks;
}

const TIME_STEPS = [HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY, 14 * DAY, 30 * DAY];

function timeTicks(from: number, to: number, width: number) {
  const max = Math.max(2, Math.floor(width / 72));
  const step = TIME_STEPS.find(s => (to - from) / s <= max) ?? 30 * DAY;
  const start = new Date(from);
  if (step < DAY) start.setHours(Math.ceil((start.getHours() + start.getMinutes() / 60) / (step / HOUR)) * (step / HOUR), 0, 0, 0);
  else start.setHours(24, 0, 0, 0);
  const ticks: number[] = [];
  for (let d = new Date(start); d.getTime() <= to;) {
    ticks.push(d.getTime());
    if (step < DAY) d.setTime(d.getTime() + step);
    else d.setDate(d.getDate() + step / DAY);
  }
  return {ticks, daily: step >= DAY};
}

const fmtTick = (t: number, daily: boolean) => new Date(t).toLocaleString(undefined, daily ? {month: 'short', day: 'numeric'} : {hour: 'numeric'});

const fmtWhen = (t: number, bucketMinutes: number) =>
  new Date(t).toLocaleString(
    undefined,
    bucketMinutes >= 24 * 60 ? {month: 'short', day: 'numeric'} : {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'},
  );

function stats(points: Pt[]) {
  if (!points.length) return null;
  let lo = Infinity,
    hi = -Infinity,
    loAt = 0,
    hiAt = 0,
    sum = 0;
  for (const {t, p} of points) {
    if (p.min < lo) [lo, loAt] = [p.min, t];
    if (p.max > hi) [hi, hiAt] = [p.max, t];
    sum += p.avg;
  }
  return {lo, hi, loAt, hiAt, avg: sum / points.length};
}

function LineChart(p: {
  label: string;
  lines: Line[];
  unit: string;
  digits: number;
  band?: Band;
  domain?: {lo: number; hi: number};
  from: number;
  to: number;
  bucketMinutes: number;
  stats?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, setHidden] = useState(() => new Set<string>());
  const [marked, setMarked] = useState(() => new Set<Stat>(['now']));
  const toggleStat = (k: Stat) => {
    const next = new Set(marked);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setMarked(next);
  };
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(200, e!.contentRect.width)));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const shown = useMemo(() => p.lines.filter(l => !hidden.has(l.key)), [p.lines, hidden]);
  const isolate = (key: string) =>
    setHidden(shown.length === 1 && shown[0]!.key === key ? new Set<string>() : new Set(p.lines.map(l => l.key).filter(k => k !== key)));

  const bucketMs = p.bucketMinutes * 60_000;
  const plotW = width - M.left - M.right;
  const x = (t: number) => M.left + ((t - p.from) / (p.to - p.from)) * plotW;
  const fmt = (v: number) => `${v.toFixed(p.digits)}${p.unit}`;
  const latest = (l: Line) => l.points.at(-1)?.p.avg;
  const single = (() => {
    if (!p.stats || shown.length !== 1) return null;
    const l = shown[0]!;
    const s = stats(l.points);
    return s && {...s, line: l, now: latest(l)!};
  })();

  const yDomain = (() => {
    if (p.domain) return {...p.domain, ticks: niceTicks(p.domain.lo, p.domain.hi)};
    const vs = shown.flatMap(l => l.points.map(q => q.p.avg));
    for (const b of [p.band?.lo, p.band?.hi]) if (b != null) vs.push(b);
    if (single && marked.has('lo')) vs.push(single.lo);
    if (single && marked.has('hi')) vs.push(single.hi);
    let lo = Math.min(...vs),
      hi = Math.max(...vs);
    const pad = Math.max((hi - lo) * 0.06, p.unit === '%' ? 1 : 0.5);
    lo -= pad;
    hi += pad;
    const ticks = niceTicks(lo, hi);
    return {lo, hi, ticks};
  })();
  const y = (v: number) => {
    const {lo, hi} = yDomain;
    return M.top + (1 - (v - lo) / (hi - lo)) * (H - M.top - M.bottom);
  };

  const paths = shown.map(l => {
    const segs: Pt[][] = [];
    for (const q of l.points) {
      const cur = segs.at(-1);
      if (cur && q.t - cur.at(-1)!.t <= bucketMs * 2.5) cur.push(q);
      else segs.push([q]);
    }
    return {
      line: l,
      d: segs
        .filter(s => s.length > 1)
        .map(s => s.map((q, i) => `${i ? 'L' : 'M'}${x(q.t).toFixed(1)},${y(q.p.avg).toFixed(1)}`).join(''))
        .join(''),
      dots: segs.filter(s => s.length === 1).map(s => s[0]!),
    };
  });

  const xt = timeTicks(p.from, p.to, plotW);
  const times = useMemo(() => [...new Set(shown.flatMap(l => l.points.map(q => q.t)))].sort((a, b) => a - b), [shown]);

  const hovered = (() => {
    const t = hover;
    if (t == null) return null;
    const hits = shown.flatMap(l => {
      let best: Pt | undefined;
      for (const q of l.points) if (!best || Math.abs(q.t - t) < Math.abs(best.t - t)) best = q;
      return best && Math.abs(best.t - t) <= bucketMs ? [{line: l, q: best}] : [];
    });
    if (!hits.length) return null;
    const at = hits.reduce((a, b) => (Math.abs(b.q.t - t) < Math.abs(a.q.t - t) ? b : a)).q.t;
    return {at, hits: hits.filter(h => Math.abs(h.q.t - at) < bucketMs / 2)};
  })();

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const t = p.from + ((px - M.left) / plotW) * (p.to - p.from);
    setHover(t >= p.from && t <= p.to ? t : null);
  };

  const onKey = (e: KeyboardEvent) => {
    const ts = times;
    if (!ts.length) return;
    const cur = hovered?.at;
    const i = cur == null ? -1 : ts.indexOf(cur);
    const step = e.shiftKey ? 6 : 1;
    let next: number | undefined;
    if (e.key === 'ArrowLeft') next = ts[i < 0 ? ts.length - 1 : Math.max(0, i - step)];
    else if (e.key === 'ArrowRight') next = ts[i < 0 ? ts.length - 1 : Math.min(ts.length - 1, i + step)];
    else if (e.key === 'Home') next = ts[0];
    else if (e.key === 'End') next = ts.at(-1);
    else if (e.key === 'Escape' && cur != null) setHover(null);
    else return;
    e.preventDefault();
    if (next != null) setHover(next);
  };

  const summary =
    `${p.label}. ` +
    shown
      .map(l => {
        const s = stats(l.points);
        return s ? `${l.label}: latest ${fmt(latest(l)!)}, low ${fmt(s.lo)}, high ${fmt(s.hi)}` : '';
      })
      .join('. ') +
    '. Use arrow keys to step through readings.';

  const band = p.band && (p.band.lo != null || p.band.hi != null) ? p.band : null;
  const last = single?.line.points.at(-1);

  return (
    <figure className="chart">
      {p.lines.length > 1 && (
        <figcaption className="chart-legend">
          {p.lines.map(l => (
            <button
              key={l.key}
              type="button"
              className="chart-key"
              aria-pressed={!hidden.has(l.key)}
              disabled={p.lines.length < 2}
              title={p.lines.length > 1 ? 'Show only this · tap again to show all' : undefined}
              onClick={() => isolate(l.key)}
            >
              <i className={l.dashed ? 'dashed' : ''} style={{color: l.color}} />
              {l.label}
              {latest(l) != null && <b>{fmt(latest(l)!)}</b>}
            </button>
          ))}
        </figcaption>
      )}
      {single && (
        <div className="chart-legend chart-stats">
          {STATS.map(st => (
            <button key={st.key} type="button" className="chart-key" aria-pressed={marked.has(st.key)} onClick={() => toggleStat(st.key)}>
              <i style={{color: statColor(st.key)}} />
              {st.label} <b>{fmt(single[st.key])}</b>
            </button>
          ))}
        </div>
      )}
      <div
        className="chart-box"
        ref={box}
        tabIndex={0}
        role="group"
        aria-label={summary}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        <svg width={width} height={H} aria-hidden="true">
          {band && (
            <rect
              className="chart-band"
              x={M.left}
              width={plotW}
              y={y(Math.min(band.hi ?? yDomain.hi, yDomain.hi))}
              height={Math.max(0, y(Math.max(band.lo ?? yDomain.lo, yDomain.lo)) - y(Math.min(band.hi ?? yDomain.hi, yDomain.hi)))}
            />
          )}
          {yDomain.ticks.map(v => (
            <g key={v} className="chart-grid">
              <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} />
              <text x={M.left - 6} y={y(v)} dy="0.32em" textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {xt.ticks.map(t => (
            <text key={t} className="chart-axis" x={x(t)} y={H - 6} textAnchor="middle">
              {fmtTick(t, xt.daily)}
            </text>
          ))}
          {paths.map(l => (
            <g key={l.line.key} style={{color: l.line.color}}>
              <path className={`chart-line ${l.line.dashed ? 'dashed' : ''}`} d={l.d} />
              {l.dots.map(q => (
                <circle key={q.t} className="chart-dot" cx={x(q.t)} cy={y(q.p.avg)} r={2.5} />
              ))}
            </g>
          ))}
          {single && last && (
            <g>
              {marked.has('avg') && (
                <line
                  className="chart-ref"
                  style={{color: statColor('avg')}}
                  x1={M.left}
                  x2={width - M.right}
                  y1={y(single.avg)}
                  y2={y(single.avg)}
                />
              )}
              {marked.has('lo') && <circle className="chart-mark" style={{fill: statColor('lo')}} cx={x(single.loAt)} cy={y(single.lo)} r={4} />}
              {marked.has('hi') && <circle className="chart-mark" style={{fill: statColor('hi')}} cx={x(single.hiAt)} cy={y(single.hi)} r={4} />}
              {marked.has('now') && <circle className="chart-mark" style={{fill: statColor('now')}} cx={x(last.t)} cy={y(last.p.avg)} r={4} />}
            </g>
          )}
          {hovered && (
            <g>
              <line className="chart-cross" x1={x(hovered.at)} x2={x(hovered.at)} y1={M.top} y2={H - M.bottom} />
              {hovered.hits.map(hit => (
                <circle key={hit.line.key} className="chart-mark" style={{fill: hit.line.color}} cx={x(hit.q.t)} cy={y(hit.q.p.avg)} r={4.5} />
              ))}
            </g>
          )}
        </svg>
        {hovered && (
          <div className={cx('chart-tip', x(hovered.at) > width / 2 && 'left')} style={{left: `${x(hovered.at)}px`}} role="status" aria-live="polite">
            <div className="chart-tip-when">{fmtWhen(hovered.at, p.bucketMinutes)}</div>
            {hovered.hits.map(hit => (
              <div key={hit.line.key} className="chart-tip-row">
                <i className={hit.line.dashed ? 'dashed' : ''} style={{color: hit.line.color}} />
                <span className="chart-tip-label">{hit.line.label}</span>
                <b>{fmt(hit.q.p.avg)}</b>
                {hit.q.p.max - hit.q.p.min >= 10 ** -p.digits && (
                  <small>
                    {hit.q.p.min.toFixed(p.digits)}–{hit.q.p.max.toFixed(p.digits)}
                  </small>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}

const zoneColor = (role: SensorRole) => `var(--zone-${role})`;

export function Climate(p: {snakeId: string; species: string | null; snake?: Snake; roles?: SensorRole[]; title?: string; openFirst?: boolean}) {
  const [range, setRange] = useStoredState<ClimateRange>('climate.range.v2', '7D', isRange);
  const [open, setOpen] = useState(() => new Set<string>(p.openFirst === false ? [] : [DEFAULT_OPEN]));
  const data = useResource(open.size > 0 && `${p.snakeId}|${range}`, key => {
    const [id, r] = key.split('|');
    return api<SnakeClimate>(`/snakes/${id}/climate?range=${r}`);
  });
  const kept = useRef<SnakeClimate | undefined>(undefined);
  if (data.data) kept.current = data.data;
  const latest = kept.current;

  const span = useMemo(() => {
    const r = latest?.range ?? range;
    const to = Date.now();
    return {from: to - CLIMATE_WINDOW[r].hours * HOUR, to};
  }, [latest, range]);
  const roles = p.roles ?? SENSOR_ROLES;
  const isolated = roles.length === 1;
  const ambientOnly = roles.some(r => AMBIENT.includes(r));
  const points = (role: SensorRole, metric: ClimateMetric) =>
    (latest?.series.find(x => x.role === role && x.metric === metric)?.points ?? []).map(q => ({t: Date.parse(q.at), p: q}));
  const lines = (metric: ClimateMetric): Line[] =>
    roles.flatMap(role => {
      const pts = points(role, metric);
      return pts.length ? [{key: role, label: ROLE_LABEL[role], color: zoneColor(role), points: pts}] : [];
    });

  const temp = lines('temp_f');
  if (isolated) {
    const set = points(roles[0]!, 'setpoint_f');
    if (set.length) temp.push({key: 'setpoint', label: 'Setpoint', color: 'var(--text-2)', dashed: true, points: set});
  }
  const rh = lines('humidity');
  const power = isolated ? lines('power_pct').map(l => ({...l, label: 'Heater power'})) : [];
  const ranges = rangesFor(p.snake, p.species);
  const heat = isolated && !AMBIENT.includes(roles[0]!);
  const onToggle = (key: string) => (isOpen: boolean) =>
    setOpen(prev => {
      const next = new Set(prev);
      if (isOpen) next.add(key);
      else next.delete(key);
      return next;
    });

  const panel = (key: string, label: string, has: boolean, chart: () => ReactNode) => (
    <Accordion key={key} label={label} open={p.openFirst !== false && key === DEFAULT_OPEN} onToggle={onToggle(key)}>
      <div className={`climate ${data.loading ? 'loading' : ''}`} aria-busy={data.loading}>
        <Segmented label="Range" value={range} options={CLIMATE_RANGES} onChange={setRange} />
        {!latest ? (
          <p className="chart-empty muted">{data.error ? 'Couldn’t load readings' : 'Loading…'}</p>
        ) : !has ? (
          <p className="chart-empty muted">No readings in this range</p>
        ) : (
          chart()
        )}
      </div>
    </Accordion>
  );

  return (
    <AccordionGroup>
      <ListSection title={p.title}>
        {panel('temp', 'Temperature', temp.length > 0, () => (
          <LineChart
            label="Temperature"
            lines={temp}
            unit="°"
            digits={1}
            band={ambientOnly ? {lo: ranges.minTempF, hi: ranges.maxTempF} : undefined}
            from={span.from}
            to={span.to}
            bucketMinutes={latest!.bucketMinutes}
            stats={isolated}
          />
        ))}
        {ambientOnly &&
          panel('rh', 'Humidity', rh.length > 0, () => (
            <LineChart
              label="Humidity"
              lines={rh}
              unit="%"
              digits={0}
              band={{lo: ranges.minHumidity, hi: ranges.maxHumidity}}
              from={span.from}
              to={span.to}
              bucketMinutes={latest!.bucketMinutes}
              stats={isolated}
            />
          ))}
        {heat &&
          panel('power', 'Heater power', power.length > 0, () => (
            <LineChart
              label="Heater power"
              lines={power}
              unit="%"
              digits={0}
              domain={{lo: 0, hi: 100}}
              from={span.from}
              to={span.to}
              bucketMinutes={latest!.bucketMinutes}
              stats={isolated}
            />
          ))}
      </ListSection>
    </AccordionGroup>
  );
}
