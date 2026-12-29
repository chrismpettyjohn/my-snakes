import {useState} from 'react';
import {ZoneList} from './Zones';
import {Climate} from './Climate';
import {Feeding} from './Feeding';
import {SnakeForm} from './SnakeForm';
import {SnakePic} from '../../lib/art';
import {subtitle} from '../../lib/format';
import {ActivityLog, AddActivityForm, ADD_ACTIVITY_FORM} from './ActivityLog';
import {Accordion, AccordionGroup, Alert, Cell, ListSection, Sheet, SheetHero} from '@ex-operato/design-kit';
import {levelsFor, speciesLevels, type Level, type LogEventType, type SensorRole, type Snake, type SnakeStatus} from '@snake/shared';

type Mode = 'view' | 'edit' | 'add';
const TITLES: Record<Mode, string> = {view: '', edit: 'Edit', add: 'Add Activity'};

export function SnakeSheet(p: {
  status?: SnakeStatus;
  snake?: Snake;
  onClose: () => void;
  onChange: () => void;
  onPick: (s: SnakeStatus, role: SensorRole) => void;
}) {
  const [mode, setMode] = useState<Mode>('view');
  const [day, setDay] = useState<Date | undefined>();
  const [addType, setAddType] = useState<LogEventType | undefined>();
  const add = (d?: Date, type?: LogEventType) => {
    setDay(d);
    setAddType(type);
    setMode('add');
  };
  const close = () => {
    setMode('view');
    setDay(undefined);
    p.onClose();
  };
  const s = p.status;
  return (
    <Sheet
      open={!!s}
      onClose={close}
      cancelLabel={mode === 'add' ? 'Cancel' : 'Close'}
      onCancel={mode === 'add' ? () => setMode('view') : undefined}
      title={mode === 'add' && addType === 'weight' ? 'Weigh-in' : TITLES[mode]}
      done={
        mode === 'view' ? (
          <button type="button" onClick={() => setMode('edit')}>
            Edit
          </button>
        ) : mode === 'add' ? (
          <button type="submit" form={ADD_ACTIVITY_FORM}>
            Add
          </button>
        ) : undefined
      }
    >
      {s &&
        (mode === 'edit' ? (
          <SnakeForm
            snake={p.snake}
            onDone={deleted => {
              setMode('view');
              p.onChange();
              if (deleted) p.onClose();
            }}
          />
        ) : mode === 'add' ? (
          <AddActivityForm
            day={day ?? new Date()}
            type={addType}
            snakeId={s.id}
            snakeName={s.name}
            onAdded={at => {
              setDay(at);
              setMode('view');
              p.onChange();
            }}
          />
        ) : (
          <>
            <SheetHero art={<SnakePic s={s} size={88} sad={s.alerts.length > 0} className="hero-avatar" />} title={s.name} sub={subtitle(s)}>
              {s.alerts.length > 0 && (
                <div className="dk-alerts hero-alerts" role="alert">
                  {s.alerts.map(a => (
                    <Alert key={a} icon="⚠️">
                      {a}
                    </Alert>
                  ))}
                </div>
              )}
            </SheetHero>
            <AccordionGroup>
              <ListSection>
                <ZoneList s={s} snake={p.snake} onPick={role => p.onPick(s, role)} />
              </ListSection>
              <Feeding s={s} onWeigh={() => add(undefined, 'weight')} onEdit={() => setMode('edit')} />
              {Object.keys(s.zones).length > 0 && <Climate snakeId={s.id} species={s.species} snake={p.snake} openFirst={false} />}
              <ActivityLog snakeId={s.id} initialDay={day} onAdd={d => add(d)} onChange={p.onChange} />
              <Details snake={p.snake} species={s.species} />
            </AccordionGroup>
          </>
        ))}
    </Sheet>
  );
}

function Details(p: {snake?: Snake; species: string | null}) {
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
