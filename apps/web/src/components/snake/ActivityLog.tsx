import {api} from '../../lib/api';
import {Icon} from '../../lib/icons';
import {QUICK_LOG} from './QuickLog';
import {LOG_STYLE} from '../../lib/art';
import {monthSpan} from '../../lib/format';
import {createLogs, LogRows} from './logs';
import {TodayPill} from '../../lib/calendar';
import {WeekStrip} from '../../lib/WeekStrip';
import {createAction} from '../../lib/action';
import {createMemo, createSignal, For, Show} from 'solid-js';
import {Accordion, AccordionGroup, Section} from '../../lib/ui';
import {addDays, midnight, onDay, toLocalInput, weekOf} from '../../lib/date';
import {isFutureLog, type CreateLogInput, type LogEventType} from '@snake/shared';

export const ADD_ACTIVITY_FORM = 'add-activity';
const ADDABLE = QUICK_LOG.flatMap(g => g.items);

export function ActivityLog(p: {snakeId: string; initialDay?: Date; onAdd: (day: Date) => void; onChange: () => void}) {
  const [selected, setSelected] = createSignal(midnight(p.initialDay ?? new Date()));
  const week = createMemo(() => weekOf(selected()));
  const logs = createLogs({path: () => `/snakes/${p.snakeId}`, from: week, to: () => addDays(week(), 7)});
  const onThisWeek = () => week().getTime() === weekOf(new Date()).getTime();
  const changed = () => {
    void logs.refetch();
    p.onChange();
  };
  const add = () => p.onAdd(selected());

  return (
    <AccordionGroup type="visual">
      <Accordion
        open={!!p.initialDay}
        label={
          <>
            <span class="grow">Calendar</span>
            <span onClick={e => e.preventDefault()}>
              <TodayPill hidden={onThisWeek()} onClick={() => setSelected(midnight(new Date()))} />
            </span>
            <span class="value" aria-live="polite">
              {monthSpan(week(), addDays(week(), 6))}
            </span>
          </>
        }
      >
        <div class="activity">
          <WeekStrip selected={selected()} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />
          <Show
            when={logs.on(selected()).length}
            fallback={
              <button type="button" class="cell activity-empty" aria-label="Add activity" disabled={logs.loading()} onClick={add}>
                <span class="grow muted">{logs.loading() ? '\u00a0' : 'No activity'}</span>
                <span class="activity-add">{Icon.plus()}</span>
              </button>
            }
          >
            <LogRows logs={logs.on(selected())} onDeleted={changed} />
            <button type="button" class="cell action activity-add-row" onClick={add}>
              {Icon.plus()}
              Add Activity
            </button>
          </Show>
        </div>
      </Accordion>
    </AccordionGroup>
  );
}

export function AddActivityForm(p: {day: Date; snakeId: string; snakeName: string; onAdded: (at: Date) => void}) {
  const [type, setType] = createSignal<LogEventType>(ADDABLE[0]!.type);
  const [when, setWhen] = createSignal(toLocalInput(onDay(p.day)));
  const {busy, error, setError, run} = createAction();

  function save(e: SubmitEvent) {
    e.preventDefault();
    if (busy()) return;
    const at = new Date(when());
    if (Number.isNaN(at.getTime())) return setError('Pick a date and time');
    if (isFutureLog(at.getTime())) return setError("Can't log in the future");
    const body: CreateLogInput = {type: type(), at: at.toISOString()};
    void run(async () => {
      await api(`/snakes/${p.snakeId}/logs`, {body});
      p.onAdded(at);
    });
  }

  return (
    <form id={ADD_ACTIVITY_FORM} onSubmit={save}>
      <Section title={p.snakeName}>
        <For each={ADDABLE}>
          {it => (
            <button type="button" class="cell" aria-pressed={type() === it.type} onClick={() => setType(it.type)}>
              <span class="log-ic" style={{'--c': LOG_STYLE[it.type].color}}>
                {LOG_STYLE[it.type].emoji}
              </span>
              <span class="grow">{it.label}</span>
              <Show when={type() === it.type}>{Icon.check()}</Show>
            </button>
          )}
        </For>
      </Section>
      <Section foot={error() ? <span class="error">{error()}</span> : undefined}>
        <label class="cell">
          <span class="grow">Date</span>
          <input
            class="value date-input"
            type="datetime-local"
            required
            max={toLocalInput(new Date())}
            value={when()}
            onInput={e => setWhen(e.currentTarget.value)}
            onClick={e => {
              try {
                e.currentTarget.showPicker();
              } catch {}
            }}
          />
        </label>
      </Section>
    </form>
  );
}
