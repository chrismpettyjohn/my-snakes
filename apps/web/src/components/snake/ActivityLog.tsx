import {api} from '../../lib/api';
import {QUICK_LOG} from './QuickLog';
import {LOG_STYLE} from '../../lib/art';
import {monthSpan} from '../../lib/format';
import {createLogs, LogRows} from './logs';
import {createMemo, createSignal, For, Show} from 'solid-js';
import {addDays, midnight, onDay, toLocalInput, weekOf} from '../../lib/date';
import {isFutureLog, type CreateLogInput, type LogEventType} from '@snake/shared';
import {Accordion, Cell, createAction, Icon, ListSection, PillButton, WeekStrip} from '@ex-operato/design-kit';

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
    <ListSection>
      <Accordion
        open={!!p.initialDay}
        label="Calendar"
        value={
          <span class="acc-value">
            <span onClick={e => e.preventDefault()}>
              <PillButton hidden={onThisWeek()} onClick={() => setSelected(midnight(new Date()))}>
                Today
              </PillButton>
            </span>
            <span aria-live="polite">{monthSpan(week(), addDays(week(), 6))}</span>
          </span>
        }
      >
        <div class="activity">
          <WeekStrip selected={selected()} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />
          <Show
            when={logs.on(selected()).length}
            fallback={
              <Cell
                class="activity-empty"
                aria-label="Add activity"
                disabled={logs.loading()}
                onClick={add}
                title={<span class="muted">{logs.loading() ? '\u00a0' : 'No activity'}</span>}
                trailing={<span class="activity-add">{Icon.plus()}</span>}
              />
            }
          >
            <LogRows logs={logs.on(selected())} onDeleted={changed} />
            <Cell action class="activity-add-row" onClick={add}>
              {Icon.plus()}
              Add Activity
            </Cell>
          </Show>
        </div>
      </Accordion>
    </ListSection>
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
      <ListSection title={p.snakeName}>
        <For each={ADDABLE}>
          {it => (
            <Cell
              aria-pressed={type() === it.type}
              onClick={() => setType(it.type)}
              lead={
                <span class="log-ic" style={{'--c': LOG_STYLE[it.type].color}}>
                  {LOG_STYLE[it.type].emoji}
                </span>
              }
              title={it.label}
              checked={type() === it.type}
            />
          )}
        </For>
      </ListSection>
      <ListSection foot={error() ? <span class="dk-error">{error()}</span> : undefined}>
        <Cell
          title="Date"
          trailing={
            <input
              class="end tint date-input"
              aria-label="Date"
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
          }
        />
      </ListSection>
    </form>
  );
}
