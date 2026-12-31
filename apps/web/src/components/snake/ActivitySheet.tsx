import {sdk} from '../../lib/client';
import {WeightLog} from './WeightLog';
import {LogRows, useLogs} from './logs';
import {longDay} from '../../lib/format';
import {useCallback, useState} from 'react';
import {LOG_STYLE, LogIcon} from '../../lib/art';
import {QUICK_LOG, WEIGHT_GROUP} from './QuickLog';
import {toastDone, useAction} from '../../lib/toast';
import type {LogEventType, SnakeLog, SnakeStatus} from '@snake/shared';
import {addMonths, midnight, monthOf, onDay, sameDay} from '../../lib/date';
import {Cell, ListSection, MonthCalendar, Sheet, LoadCell} from '@ex-operato/design-kit';

type Group = (typeof QUICK_LOG)[number];

export function ActivitySheet(p: {snake?: SnakeStatus; group?: string; onClose: () => void; onChange: () => void}) {
  const group = QUICK_LOG.find(g => g.group === p.group);
  const target = p.snake && group ? {s: p.snake, g: group} : undefined;
  const weighing = target?.g.group === WEIGHT_GROUP;
  return (
    <Sheet open={!!target} onClose={p.onClose} title={weighing ? `${target.s.name}’s Weight` : group?.group}>
      {target && weighing && (
        <WeightLog
          key={target.s.id}
          snakeId={target.s.id}
          snakeName={target.s.name}
          onSaved={() => {
            p.onChange();
            p.onClose();
          }}
        />
      )}
      {target && !weighing && (
        <GroupLog key={`${target.s.id}:${target.g.group}`} snakeId={target.s.id} snakeName={target.s.name} group={target.g} onChange={p.onChange} />
      )}
    </Sheet>
  );
}

function GroupLog(p: {snakeId: string; snakeName: string; group: Group; onChange: () => void}) {
  const items = p.group.items;
  const keep = useCallback((l: SnakeLog) => items.some(it => it === l.type), [items]);
  const [selected, setSelected] = useState(() => midnight(new Date()));
  const month = monthOf(selected);
  const logs = useLogs({of: 'snakes', id: p.snakeId, from: month, to: addMonths(month, 1), keep});
  const changed = () => {
    void logs.refetch();
    p.onChange();
  };

  const {busy, run} = useAction();
  const log = (type: LogEventType) => {
    if (busy) return;
    void run(async () => {
      await sdk.snakes.addLog(p.snakeId, {type, at: onDay(selected).toISOString()});
      toastDone(`Logged for ${p.snakeName}: ${LOG_STYLE[type].label}`);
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
          <Cell title={<span className="dk-quiet">{logs.loading ? ' ' : 'Nothing logged'}</span>} />
        )}
      </ListSection>
      <ListSection>
        {items.map(it => (
          <Cell key={it} action disabled={busy} onClick={() => log(it)} lead={<LogIcon type={it} />} title={LOG_STYLE[it].label} />
        ))}
      </ListSection>
    </div>
  );
}
