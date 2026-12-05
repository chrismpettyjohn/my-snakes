import {ZoneList} from './Zones';
import {Climate} from './Climate';
import {SnakeForm} from './SnakeForm';
import {SnakePic} from '../../lib/art';
import {subtitle} from '../../lib/format';
import {createSignal, For, Match, Show, Switch} from 'solid-js';
import {findSpecies, type SpeciesPreset} from '../../lib/species';
import type {SensorRole, Snake, SnakeStatus} from '@snake/shared';
import {ActivityLog, AddActivityForm, ADD_ACTIVITY_FORM} from './ActivityLog';
import {Accordion, AccordionGroup, Alert, Cell, ListSection, Sheet, SheetHero} from '@ex-operato/design-kit';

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
              <SheetHero art={<SnakePic s={s()} size={88} sad={s().alerts.length > 0} class="hero-avatar" />} title={s().name} sub={subtitle(s())}>
                <Show when={s().alerts.length}>
                  <div class="dk-alerts hero-alerts" role="alert">
                    <For each={s().alerts}>{a => <Alert icon="⚠️">{a}</Alert>}</For>
                  </div>
                </Show>
              </SheetHero>
              <AccordionGroup>
                <ListSection>
                  <ZoneList s={s()} snake={p.snake} onPick={role => p.onPick(s(), role)} />
                </ListSection>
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

const row = (label: string, value: string) => <Cell title={label} value={value} />;

const split = (label: string, day: number, night: number) => (
  <>
    <Cell parent title={label} />
    <Cell child title="Day" value={`${day}°F`} />
    <Cell child title="Night" value={`${night}°F`} />
  </>
);

function Details(p: {snake?: Snake; sp?: SpeciesPreset}) {
  const custom = () => p.snake && (p.snake.minTempF != null || p.snake.minHumidity != null) && p.snake;
  return (
    <Show when={custom() || p.sp}>
      <AccordionGroup>
        <ListSection>
          <Show when={custom()}>
            {a => (
              <Accordion label="Alert ranges">
                {row('Ambient temperature', range(a().minTempF, a().maxTempF, '°F'))}
                {row('Ambient humidity', range(a().minHumidity, a().maxHumidity, '%'))}
              </Accordion>
            )}
          </Show>
          <Show when={p.sp}>
            {sp => (
              <>
                <Accordion label="Herpstat program">
                  {split('Basking', sp().herpstat.baskDay, sp().herpstat.baskNight)}
                  {split('RHP', sp().herpstat.rhpDay, sp().herpstat.rhpNight)}
                  {row('Alarms', `${sp().herpstat.lowAlarm}–${sp().herpstat.highAlarm}°F`)}
                </Accordion>
                <Accordion label="Govee alarms">
                  {row('Temperature', `${sp().minTempF}–${sp().maxTempF}°F`)}
                  {row('Humidity', `${sp().minHumidity}–${sp().maxHumidity}%`)}
                </Accordion>
              </>
            )}
          </Show>
        </ListSection>
      </AccordionGroup>
    </Show>
  );
}
