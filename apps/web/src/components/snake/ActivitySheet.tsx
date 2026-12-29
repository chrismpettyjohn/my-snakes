import {api} from '../../lib/client';
import {QUICK_LOG} from './QuickLog';
import {LOG_STYLE} from '../../lib/art';
import {LogRows, useLogs} from './logs';
import {longDay} from '../../lib/format';
import {useCallback, useState} from 'react';
import {LoadCell} from '../../lib/LoadError';
import {parseGrams, WeightCell} from './WeightCell';
import {toastDone, useAction} from '../../lib/toast';
import {addMonths, midnight, monthOf, onDay, sameDay} from '../../lib/date';
import {Cell, ListSection, MonthCalendar, Sheet, vars} from '@ex-operato/design-kit';
import type {CreateLogInput, LogEventType, SnakeLog, SnakeStatus} from '@snake/shared';

type Group = (typeof QUICK_LOG)[number];

export function ActivitySheet(p: {snake?: SnakeStatus; group?: string; onClose: () => void; onChange: () => void}) {
  const group = QUICK_LOG.find(g => g.group === p.group);
  const target = p.snake && group ? {s: p.snake, g: group} : undefined;
  return (
    <Sheet open={!!target} onClose={p.onClose} title={group?.group}>
      {target && (
        <GroupLog key={`${target.s.id}:${target.g.group}`} snakeId={target.s.id} snakeName={target.s.name} group={target.g} onChange={p.onChange} />
      )}
    </Sheet>
  );
}

function GroupLog(p: {snakeId: string; snakeName: string; group: Group; onChange: () => void}) {
  const items = p.group.items;
  const keep = useCallback((l: SnakeLog) => items.some(it => it.type === l.type), [items]);
  const [selected, setSelected] = useState(() => midnight(new Date()));
  const month = monthOf(selected);
  const logs = useLogs({path: `/snakes/${p.snakeId}`, from: month, to: addMonths(month, 1), keep});
  const changed = () => {
    void logs.refetch();
    p.onChange();
  };

  const [weight, setWeight] = useState('');
  const grams = parseGrams(weight);
  const weighs = items.some(it => it.type === 'weight');
  const {busy, run} = useAction();
  const log = (type: LogEventType) => {
    if (busy || (type === 'weight' && grams == null)) return;
    const body: CreateLogInput = {type, at: onDay(selected).toISOString(), value: type === 'weight' ? grams : undefined};
    void run(async () => {
      await api(`/snakes/${p.snakeId}/logs`, {body});
      toastDone(`Logged for ${p.snakeName}: ${LOG_STYLE[type].label}`);
      setWeight('');
      changed();
    });
  };
  const today = logs.on(selected);

  return (
    <div className="activity">
      <ListSection title={p.snakeName}>
        <MonthCalendar selected={selected} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />
      </ListSection>
      <ListSection title={sameDay(selected, new Date()) ? 'Today' : longDay(selected)}>
        {logs.failed ? (
          <LoadCell what="activity" error onRetry={logs.refetch} />
        ) : today.length ? (
          <LogRows logs={today} onDeleted={changed} />
        ) : (
          <Cell title={<span className="muted">{logs.loading ? ' ' : 'Nothing logged'}</span>} />
        )}
      </ListSection>
      <form
        onSubmit={e => {
          e.preventDefault();
          if (weighs) log('weight');
        }}
      >
        <ListSection>
          {weighs && <WeightCell value={weight} onInput={setWeight} />}
          {items.map(it => (
            <Cell
              key={it.type}
              action
              disabled={busy || (it.type === 'weight' && grams == null)}
              onClick={() => log(it.type)}
              lead={
                <span className="log-ic" style={vars({'--c': LOG_STYLE[it.type].color})}>
                  {LOG_STYLE[it.type].emoji}
                </span>
              }
              title={it.type === 'weight' ? 'Log Weigh-in' : it.label}
            />
          ))}
        </ListSection>
      </form>
    </div>
  );
}
