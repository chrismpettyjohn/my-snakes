import {ZoneList} from './Zones';
import {Climate} from './Climate';
import {SnakeForm} from './SnakeForm';
import {SnakePic} from '../../lib/art';
import {subtitle} from '../../lib/format';
import {Accordion, AccordionGroup, Sheet} from '../../lib/ui';
import {createSignal, For, Match, Show, Switch} from 'solid-js';
import {findSpecies, type SpeciesPreset} from '../../lib/species';
import type {SensorRole, Snake, SnakeStatus} from '@snake/shared';
import {ActivityLog, AddActivityForm, ADD_ACTIVITY_FORM} from './ActivityLog';

type Mode = 'view' | 'edit' | 'add';
const TITLES: Record<Mode, string> = {view: '', edit: 'Edit', add: 'Add Activity'};

export function SnakeSheet(p: {
  status?: SnakeStatus;
  snake?: Snake;
  onClose: () => void;
  onChange: () => void;
  onPick: (s: SnakeStatus, role: SensorRole) => void;
}) {
  const [mode, setMode] = createSignal<Mode>('view');
  const [day, setDay] = createSignal<Date | undefined>();
  const close = () => {
    setMode('view');
    setDay(undefined);
    p.onClose();
  };
  return (
    <Sheet
      open={!!p.status}
      onClose={close}
      onCancel={mode() === 'add' ? () => setMode('view') : undefined}
      title={TITLES[mode()]}
      done={
        mode() === 'view' ? (
          <button type="button" onClick={() => setMode('edit')}>
            Edit
          </button>
        ) : mode() === 'add' ? (
          <button type="submit" form={ADD_ACTIVITY_FORM}>
            Add
          </button>
        ) : undefined
      }
    >
      <Show when={p.status}>
        {s => (
          <Switch>
            <Match when={mode() === 'edit'}>
              <SnakeForm
                snake={p.snake}
                onDone={deleted => {
                  setMode('view');
                  p.onChange();
                  if (deleted) p.onClose();
                }}
              />
            </Match>
            <Match when={mode() === 'add'}>
              <AddActivityForm
                day={day() ?? new Date()}
                snakeId={s().id}
                snakeName={s().name}
                onAdded={at => {
                  setDay(at);
                  setMode('view');
                  p.onChange();
                }}
              />
            </Match>
            <Match when={mode() === 'view'}>
              <div class="sheet-hero">
                <SnakePic s={s()} size={88} sad={s().alerts.length > 0} class="hero-avatar" />
                <h1>{s().name}</h1>
                <Show when={subtitle(s())}>
                  <p class="muted">{subtitle(s())}</p>
                </Show>
                <Show when={s().alerts.length}>
                  <div class="alerts" role="alert">
                    <For each={s().alerts}>
                      {a => (
                        <div class="alert-banner">
                          <span class="alert-ic">⚠️</span>
                          <span class="grow">{a}</span>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
              <AccordionGroup type="linked">
                <AccordionGroup type="visual">
                  <ZoneList s={s()} snake={p.snake} onPick={role => p.onPick(s(), role)} />
                </AccordionGroup>
                <Show when={Object.keys(s().zones).length}>
                  <Climate snakeId={s().id} species={s().species} snake={p.snake} openFirst={false} />
                </Show>
                <ActivityLog
                  snakeId={s().id}
                  initialDay={day()}
                  onAdd={d => {
                    setDay(d);
                    setMode('add');
                  }}
                  onChange={p.onChange}
                />
                <Details snake={p.snake} sp={findSpecies(s().species)} />
              </AccordionGroup>
            </Match>
          </Switch>
        )}
      </Show>
    </Sheet>
  );
}

const range = (lo: number | null | undefined, hi: number | null | undefined, unit: string) => `${lo ?? '–'}–${hi ?? '–'}${unit}`;

const row = (label: string, value: string) => (
  <div class="cell">
    <span class="grow">{label}</span>
    <span class="value">{value}</span>
  </div>
);

const split = (label: string, day: number, night: number) => (
  <>
    <div class="cell parent">
      <span class="grow">{label}</span>
    </div>
    <div class="cell child">
      <span class="grow">Day</span>
      <span class="value">{day}°F</span>
    </div>
    <div class="cell child">
      <span class="grow">Night</span>
      <span class="value">{night}°F</span>
    </div>
  </>
);

const title = (t: string) => <span class="grow">{t}</span>;

function Details(p: {snake?: Snake; sp?: SpeciesPreset}) {
  const custom = () => p.snake && (p.snake.minTempF != null || p.snake.minHumidity != null) && p.snake;
  return (
    <Show when={custom() || p.sp}>
      <AccordionGroup type="linked">
        <AccordionGroup type="visual">
          <Show when={custom()}>
            {a => (
              <Accordion label={title('Alert ranges')}>
                {row('Ambient temperature', range(a().minTempF, a().maxTempF, '°F'))}
                {row('Ambient humidity', range(a().minHumidity, a().maxHumidity, '%'))}
              </Accordion>
            )}
          </Show>
          <Show when={p.sp}>
            {sp => (
              <>
                <Accordion label={title('Herpstat program')}>
                  {split('Basking', sp().herpstat.baskDay, sp().herpstat.baskNight)}
                  {split('RHP', sp().herpstat.rhpDay, sp().herpstat.rhpNight)}
                  {row('Alarms', `${sp().herpstat.lowAlarm}–${sp().herpstat.highAlarm}°F`)}
                </Accordion>
                <Accordion label={title('Govee alarms')}>
                  {row('Temperature', `${sp().minTempF}–${sp().maxTempF}°F`)}
                  {row('Humidity', `${sp().minHumidity}–${sp().maxHumidity}%`)}
                </Accordion>
              </>
            )}
          </Show>
        </AccordionGroup>
      </AccordionGroup>
    </Show>
  );
}
