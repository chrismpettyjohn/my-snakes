import {Zones} from './Zones';
import {A} from '@solidjs/router';
import {SnakeForm} from './SnakeForm';
import {SnakePic} from '../../lib/art';
import {subtitle} from '../../lib/format';
import {Section, Sheet} from '../../lib/ui';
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
                <Zones s={s()} onPick={role => p.onPick(s(), role)} />
              </div>
              <ActivityLog
                snakeId={s().id}
                initialDay={day()}
                onAdd={d => {
                  setDay(d);
                  setMode('add');
                }}
                onChange={p.onChange}
              />
              <Show when={p.snake && (p.snake.minTempF != null || p.snake.minHumidity != null) && p.snake}>{a => <AlertRanges snake={a()} />}</Show>
              <Show when={findSpecies(s().species)}>{sp => <Recommended sp={sp()} />}</Show>
              <Show when={!Object.keys(s().zones).length}>
                <Section
                  foot={
                    <>
                      Link sensors to {s().name} in{' '}
                      <A href="/settings" onClick={close}>
                        Settings
                      </A>
                      .
                    </>
                  }
                >
                  <div class="cell">
                    <span class="grow muted">No zones linked</span>
                  </div>
                </Section>
              </Show>
            </Match>
          </Switch>
        )}
      </Show>
    </Sheet>
  );
}

const range = (lo: number | null, hi: number | null, unit: string) => `${lo ?? '–'}–${hi ?? '–'}${unit}`;

function AlertRanges(p: {snake: Snake}) {
  return (
    <Section title="Alert ranges">
      <div class="cell">
        <span class="log-ic" style={{'--c': '#ff9f0a'}}>
          🌡️
        </span>
        <span class="grow">Ambient temperature</span>
        <span class="value">{range(p.snake.minTempF, p.snake.maxTempF, '°F')}</span>
      </div>
      <div class="cell">
        <span class="log-ic" style={{'--c': '#64d2ff'}}>
          💧
        </span>
        <span class="grow">Ambient humidity</span>
        <span class="value">{range(p.snake.minHumidity, p.snake.maxHumidity, '%')}</span>
      </div>
    </Section>
  );
}

function Recommended(p: {sp: SpeciesPreset}) {
  const h = p.sp.herpstat;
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
  return (
    <>
      <Section title={`Herpstat · ${p.sp.name}`} foot="Recommended thermostat program for this species.">
        {split('Basking', h.baskDay, h.baskNight)}
        {split('RHP', h.rhpDay, h.rhpNight)}
        {row('Alarms', `${h.lowAlarm}–${h.highAlarm}°F`)}
      </Section>
      <Section title="Govee alarms">
        {row('Temperature', `${p.sp.minTempF}–${p.sp.maxTempF}°F`)}
        {row('Humidity', `${p.sp.minHumidity}–${p.sp.maxHumidity}%`)}
      </Section>
    </>
  );
}
