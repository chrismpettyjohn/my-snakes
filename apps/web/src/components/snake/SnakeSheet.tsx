import {useState} from 'react';
import {ZoneList} from './Zones';
import {Climate} from './Climate';
import {Feeding} from './Feeding';
import {SnakeForm} from './SnakeForm';
import {SnakePic} from '../../lib/art';
import {subtitle} from '../../lib/format';
import {ActivityLog, AddActivityForm, ADD_ACTIVITY_FORM} from './ActivityLog';
import {Accordion, AccordionGroup, Alert, Cell, ListSection, Sheet, SheetHero} from '@ex-operato/design-kit';
import {findSpecies, type LogEventType, type SensorRole, type Snake, type SnakeStatus, type SpeciesPreset} from '@snake/shared';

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
              <Details snake={p.snake} sp={findSpecies(s.species)} />
            </AccordionGroup>
          </>
        ))}
    </Sheet>
  );
}

const range = (lo: number | null | undefined, hi: number | null | undefined, unit: string) => `${lo ?? '–'}–${hi ?? '–'}${unit}`;

const row = (label: string, value: string) => <Cell title={label} value={value} />;

const split = (label: string, day: number, night: number) => (
  <>
    <Cell parent title={label} />
    <Cell child title="Day" value={`${day}°F`} />
    <Cell child title="Night" value={`${night}°F`} />
  </>
);

function Details(p: {snake?: Snake; sp?: SpeciesPreset}) {
  const a = p.snake && (p.snake.minTempF != null || p.snake.minHumidity != null) ? p.snake : undefined;
  const sp = p.sp;
  if (!a && !sp) return null;
  return (
    <AccordionGroup>
      <ListSection>
        {a && (
          <Accordion label="Alert ranges">
            {row('Ambient temperature', range(a.minTempF, a.maxTempF, '°F'))}
            {row('Ambient humidity', range(a.minHumidity, a.maxHumidity, '%'))}
          </Accordion>
        )}
        {sp && (
          <>
            <Accordion label="Herpstat program">
              {split('Basking', sp.herpstat.baskDay, sp.herpstat.baskNight)}
              {split('RHP', sp.herpstat.rhpDay, sp.herpstat.rhpNight)}
              {row('Alarms', `${sp.herpstat.lowAlarm}–${sp.herpstat.highAlarm}°F`)}
            </Accordion>
            <Accordion label="Govee alarms">
              {row('Temperature', `${sp.minTempF}–${sp.maxTempF}°F`)}
              {row('Humidity', `${sp.minHumidity}–${sp.maxHumidity}%`)}
            </Accordion>
          </>
        )}
      </ListSection>
    </AccordionGroup>
  );
}
