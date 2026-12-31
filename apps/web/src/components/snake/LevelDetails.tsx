import {levelsFor, speciesLevels, type Level, type Snake} from '@snake/shared';
import {Accordion, AccordionGroup, Cell, ListSection} from '@ex-operato/design-kit';

export function LevelDetails(p: {snake?: Snake; species: string | null}) {
  const levels = levelsFor(p.snake, p.species);
  const defaults = speciesLevels(p.species);
  const has = (...keys: Level[]) => keys.some(k => levels[k] != null || defaults[k] != null);
  const text = (from: typeof levels, unit: string, keys: Level[]) => {
    const [lo, hi] = keys.map(k => from[k]);
    if (keys.length === 1) return lo == null ? 'Off' : `${lo}${unit}`;
    if (lo == null && hi == null) return 'Off';
    if (lo == null) return `Up to ${hi}${unit}`;
    if (hi == null) return `${lo}${unit} and up`;
    return `${lo}–${hi}${unit}`;
  };
  const row = (label: string, unit: string, keys: Level[], child = false) => {
    const custom = keys.some(k => defaults[k] != null && levels[k] !== defaults[k]);
    return has(...keys) ? (
      <Cell child={child} title={label} detail={custom ? `Default ${text(defaults, unit, keys)}` : undefined} value={text(levels, unit, keys)} />
    ) : null;
  };
  const split = (label: string, day: Level, night: Level) =>
    has(day, night) && (
      <>
        <Cell parent title={label} />
        {row('Day', '°F', [day], true)}
        {row('Night', '°F', [night], true)}
      </>
    );
  const ranges = has('minTempF', 'maxTempF', 'minHumidity', 'maxHumidity');
  const program = has('baskDay', 'baskNight', 'rhpDay', 'rhpNight', 'lowAlarm', 'highAlarm');
  if (!ranges && !program) return null;
  return (
    <AccordionGroup>
      <ListSection>
        {ranges && (
          <Accordion label="Alert ranges">
            {row('Ambient temperature', '°F', ['minTempF', 'maxTempF'])}
            {row('Ambient humidity', '%', ['minHumidity', 'maxHumidity'])}
          </Accordion>
        )}
        {program && (
          <Accordion label="Herpstat program">
            {split('Basking', 'baskDay', 'baskNight')}
            {split('RHP', 'rhpDay', 'rhpNight')}
            {row('Alarms', '°F', ['lowAlarm', 'highAlarm'])}
          </Accordion>
        )}
        {ranges && (
          <Accordion label="Govee alarms">
            {row('Temperature', '°F', ['minTempF', 'maxTempF'])}
            {row('Humidity', '%', ['minHumidity', 'maxHumidity'])}
          </Accordion>
        )}
      </ListSection>
    </AccordionGroup>
  );
}
