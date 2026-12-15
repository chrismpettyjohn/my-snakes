import {rangesFor} from './health';
import {api} from '../../lib/client';
import {HOUR, LineChart, type Line} from './LineChart';
import {useMemo, useState, type ReactNode} from 'react';
import {Accordion, AccordionGroup, ListSection, Segmented, useResource, useStoredState} from '@ex-operato/design-kit';
import {
  CLIMATE_RANGES,
  CLIMATE_WINDOW,
  ROLE_LABEL,
  SENSOR_ROLES,
  type ClimateMetric,
  type ClimateRange,
  type SensorRole,
  type Snake,
  type SnakeClimate,
} from '@snake/shared';

const AMBIENT: SensorRole[] = ['hot', 'cold'];
const DEFAULT_OPEN = 'temp';
const isRange = (v: string): v is ClimateRange => (CLIMATE_RANGES as readonly string[]).includes(v);

const zoneColor = (role: SensorRole) => `var(--zone-${role})`;

export function Climate(p: {snakeId: string; species: string | null; snake?: Snake; roles?: SensorRole[]; title?: string; openFirst?: boolean}) {
  const [range, setRange] = useStoredState<ClimateRange>('climate.range.v2', '7D', isRange);
  const [open, setOpen] = useState(() => new Set<string>(p.openFirst === false ? [] : [DEFAULT_OPEN]));
  const data = useResource(open.size > 0 && `${p.snakeId}|${range}`, async key => {
    const [id, r] = key.split('|');
    const climate = await api<SnakeClimate>(`/snakes/${id}/climate?range=${r}`);
    return {...climate, at: Date.now()};
  });
  const [latest, setLatest] = useState(data.data);
  if (data.data && data.data !== latest) setLatest(data.data);

  const span = useMemo(() => {
    const to = latest?.at ?? 0;
    return {from: to - CLIMATE_WINDOW[latest?.range ?? range].hours * HOUR, to};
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
