import {api} from '../../lib/api';
import {Icon} from '../../lib/icons';
import {QUICK_LOG} from './QuickLog';
import {Section} from '../../lib/ui';
import {LOG_STYLE} from '../../lib/art';
import {SwipeRow} from '../../lib/SwipeRow';
import {WeekStrip} from '../../lib/WeekStrip';
import {createAction} from '../../lib/action';
import {clock, monthSpan} from '../../lib/format';
import {createMemo, createResource, createSignal, For, Show} from 'solid-js';
import {addDays, dayKey, midnight, onDay, toLocalInput, weekOf} from '../../lib/date';
import {isFutureLog, type CreateLogInput, type LogEventType, type SnakeLog} from '@snake/shared';

export const ADD_ACTIVITY_FORM = 'add-activity';
const ADDABLE = QUICK_LOG.flatMap(g => g.items);

function weekLogs(snakeId: () => string, week: () => number) {
  const [logs, {refetch}] = createResource(
    () => ({id: snakeId(), start: week()}),
    async ({id, start}) => {
      const range = new URLSearchParams({from: new Date(start).toISOString(), to: addDays(new Date(start), 7).toISOString()});
      return {start, rows: await api<SnakeLog[]>(`/snakes/${id}/logs?${range}`)};
    },
  );
  const loading = () => logs.latest?.start !== week();
  const byDay = createMemo(() => {
    const m = new Map<string, SnakeLog[]>();
    if (loading()) return m;
    for (const l of logs.latest!.rows) {
      const k = dayKey(new Date(l.at));
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return m;
  });
  return {loading, refetch, on: (d: Date) => byDay().get(dayKey(d)) ?? []};
}

export function ActivityLog(p: {snakeId: string; initialDay?: Date; onAdd: (day: Date) => void; onChange: () => void}) {
  const [selected, setSelected] = createSignal(midnight(p.initialDay ?? new Date()));
  const week = createMemo(() => weekOf(selected()).getTime());
  const logs = weekLogs(() => p.snakeId, week);
  const onThisWeek = () => week() === weekOf(new Date()).getTime();

  const [openId, setOpenId] = createSignal<string | null>(null);
  const del = createAction();
  const remove = (id: string) =>
    del.run(async () => {
      await api(`/snakes/${p.snakeId}/logs/${id}`, {method: 'DELETE'});
      setOpenId(null);
      void logs.refetch();
      p.onChange();
    });
  const add = () => p.onAdd(selected());

  return (
    <div class="activity">
      <Section
        title={
          <>
            <span aria-live="polite">{monthSpan(new Date(week()), addDays(new Date(week()), 6))}</span>
            <button
              type="button"
              class="today-pill"
              disabled={onThisWeek()}
              aria-hidden={onThisWeek()}
              onClick={() => setSelected(midnight(new Date()))}
            >
              Today
            </button>
          </>
        }
        foot={del.error() ? <span class="error">{del.error()}</span> : undefined}
      >
        <WeekStrip
          selected={selected()}
          onSelect={setSelected}
          dots={d => [...new Set(logs.on(d).map(l => LOG_STYLE[l.type].color))]}
          describe={d => (logs.on(d).length ? `${logs.on(d).length} logged` : '')}
        />
        <Show
          when={logs.on(selected()).length}
          fallback={
            <button type="button" class="cell activity-empty" aria-label="Add activity" disabled={logs.loading()} onClick={add}>
              <span class="grow muted">{logs.loading() ? ' ' : 'No activity'}</span>
              <span class="activity-add">{Icon.plus()}</span>
            </button>
          }
        >
          <For each={logs.on(selected())}>
            {l => (
              <SwipeRow open={openId() === l.id} onOpen={o => setOpenId(o ? l.id : null)} onDelete={() => void remove(l.id)} busy={del.busy()}>
                <LogLine log={l} />
              </SwipeRow>
            )}
          </For>
          <button type="button" class="cell action activity-add-row" onClick={add}>
            {Icon.plus()}
            Add Activity
          </button>
        </Show>
      </Section>
    </div>
  );
}

function LogLine(p: {log: SnakeLog}) {
  const st = () => LOG_STYLE[p.log.type];
  const detail = () => [p.log.value != null ? `${p.log.value} g` : null, p.log.notes].filter(Boolean);
  return (
    <>
      <span class="log-ic" style={{'--c': st().color}}>
        {st().emoji}
      </span>
      <span class="grow">
        <span class="title">{[st().label, ...detail()].join(' · ')}</span>
      </span>
      <span class="value">{clock(p.log.at)}</span>
    </>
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
