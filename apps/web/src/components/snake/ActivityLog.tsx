import {api} from '../../lib/client';
import {QUICK_LOG} from './QuickLog';
import {LOG_STYLE} from '../../lib/art';
import {LogRows, useLogs} from './logs';
import {monthSpan} from '../../lib/format';
import {useState, type FormEvent} from 'react';
import {parseGrams, WeightCell} from './WeightCell';
import {addDays, midnight, onDay, toLocalInput, weekOf} from '../../lib/date';
import {isFutureLog, type CreateLogInput, type LogEventType} from '@snake/shared';
import {Accordion, Cell, Icon, ListSection, PillButton, useAction, vars, WeekStrip} from '@ex-operato/design-kit';

export const ADD_ACTIVITY_FORM = 'add-activity';
const ADDABLE = QUICK_LOG.flatMap(g => g.items);

export function ActivityLog(p: {snakeId: string; initialDay?: Date; onAdd: (day: Date) => void; onChange: () => void}) {
  const [selected, setSelected] = useState(() => midnight(p.initialDay ?? new Date()));
  const week = weekOf(selected);
  const logs = useLogs({path: `/snakes/${p.snakeId}`, from: week, to: addDays(week, 7)});
  const onThisWeek = week.getTime() === weekOf(new Date()).getTime();
  const changed = () => {
    void logs.refetch();
    p.onChange();
  };
  const add = () => p.onAdd(selected);
  const today = logs.on(selected);

  return (
    <ListSection>
      <Accordion
        open={!!p.initialDay}
        label="Calendar"
        value={
          <span className="acc-value">
            <span onClick={e => e.preventDefault()}>
              <PillButton hidden={onThisWeek} onClick={() => setSelected(midnight(new Date()))}>
                Today
              </PillButton>
            </span>
            <span aria-live="polite">{monthSpan(week, addDays(week, 6))}</span>
          </span>
        }
      >
        <div className="activity">
          <WeekStrip selected={selected} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />
          {today.length ? (
            <>
              <LogRows logs={today} onDeleted={changed} />
              <Cell action className="activity-add-row" onClick={add}>
                {Icon.plus()}
                Add Activity
              </Cell>
            </>
          ) : (
            <Cell
              className="activity-empty"
              aria-label="Add activity"
              disabled={logs.loading}
              onClick={add}
              title={<span className="muted">{logs.loading ? ' ' : 'No activity'}</span>}
              trailing={<span className="activity-add">{Icon.plus()}</span>}
            />
          )}
        </div>
      </Accordion>
    </ListSection>
  );
}

export function AddActivityForm(p: {day: Date; type?: LogEventType; snakeId: string; snakeName: string; onAdded: (at: Date) => void}) {
  const [type, setType] = useState<LogEventType>(p.type ?? ADDABLE[0]!.type);
  const [weight, setWeight] = useState('');
  const [when, setWhen] = useState(() => toLocalInput(onDay(p.day)));
  const {busy, error, setError, run} = useAction();

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const at = new Date(when);
    if (Number.isNaN(at.getTime())) return setError('Pick a date and time');
    if (isFutureLog(at.getTime())) return setError("Can't log in the future");
    const grams = parseGrams(weight);
    if (type === 'weight' && grams == null) return setError('Enter a weight in grams');
    const body: CreateLogInput = {type, at: at.toISOString(), value: type === 'weight' ? grams : undefined};
    void run(async () => {
      await api(`/snakes/${p.snakeId}/logs`, {body});
      p.onAdded(at);
    });
  }

  return (
    <form id={ADD_ACTIVITY_FORM} onSubmit={save}>
      <ListSection title={p.snakeName}>
        {ADDABLE.map(it => (
          <Cell
            key={it.type}
            aria-pressed={type === it.type}
            onClick={() => setType(it.type)}
            lead={
              <span className="log-ic" style={vars({'--c': LOG_STYLE[it.type].color})}>
                {LOG_STYLE[it.type].emoji}
              </span>
            }
            title={it.label}
            checked={type === it.type}
          />
        ))}
      </ListSection>
      <ListSection foot={error ? <span className="dk-error">{error}</span> : undefined}>
        {type === 'weight' && <WeightCell value={weight} onInput={setWeight} />}
        <Cell
          title="Date"
          trailing={
            <input
              className="end tint date-input"
              aria-label="Date"
              type="datetime-local"
              required
              max={toLocalInput(new Date())}
              value={when}
              onChange={e => setWhen(e.currentTarget.value)}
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
