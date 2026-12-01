import {api} from '../../lib/api';
import {QUICK_LOG} from './QuickLog';
import {LOG_STYLE} from '../../lib/art';
import {longDay} from '../../lib/format';
import {createLogs, LogRows} from './logs';
import {Section, Sheet} from '../../lib/ui';
import {createAction} from '../../lib/action';
import {MonthCalendar} from '../../lib/MonthCalendar';
import {createMemo, createSignal, For, Show} from 'solid-js';
import {addMonths, midnight, monthOf, onDay, sameDay} from '../../lib/date';
import type {CreateLogInput, LogEventType, SnakeStatus} from '@snake/shared';

type Group = (typeof QUICK_LOG)[number];

export function ActivitySheet(p: {snake?: SnakeStatus; group?: string; onClose: () => void; onChange: () => void}) {
  const group = () => QUICK_LOG.find(g => g.group === p.group);
  const target = () => (p.snake && group() ? {s: p.snake, g: group()!} : undefined);
  return (
    <Sheet open={!!target()} onClose={p.onClose} title={group()?.group}>
      <Show when={target()} keyed>
        {t => <GroupLog snakeId={t.s.id} snakeName={t.s.name} group={t.g} onChange={p.onChange} />}
      </Show>
    </Sheet>
  );
}

function GroupLog(p: {snakeId: string; snakeName: string; group: Group; onChange: () => void}) {
  const types = new Set(p.group.items.map(it => it.type));
  const [selected, setSelected] = createSignal(midnight(new Date()));
  const month = createMemo(() => monthOf(selected()));
  const logs = createLogs({snakeId: () => p.snakeId, from: month, to: () => addMonths(month(), 1), keep: l => types.has(l.type)});
  const changed = () => {
    void logs.refetch();
    p.onChange();
  };

  const {busy, error, run} = createAction();
  const log = (type: LogEventType) => {
    if (busy()) return;
    const body: CreateLogInput = {type, at: onDay(selected()).toISOString()};
    void run(async () => {
      await api(`/snakes/${p.snakeId}/logs`, {body});
      changed();
    });
  };

  return (
    <div class="activity">
      <Section title={p.snakeName}>
        <MonthCalendar selected={selected()} onSelect={setSelected} dots={logs.dots} describe={logs.describe} />
      </Section>
      <Section title={sameDay(selected(), new Date()) ? 'Today' : longDay(selected())}>
        <Show
          when={logs.on(selected()).length}
          fallback={
            <div class="cell">
              <span class="grow muted">{logs.loading() ? ' ' : 'Nothing logged'}</span>
            </div>
          }
        >
          <LogRows snakeId={p.snakeId} logs={logs.on(selected())} onDeleted={changed} />
        </Show>
      </Section>
      <Section foot={error() ? <span class="error">{error()}</span> : undefined}>
        <For each={p.group.items}>
          {it => (
            <button type="button" class="cell action" disabled={busy()} onClick={() => log(it.type)}>
              <span class="log-ic" style={{'--c': LOG_STYLE[it.type].color}}>
                {LOG_STYLE[it.type].emoji}
              </span>
              <span class="grow">{it.label}</span>
            </button>
          )}
        </For>
      </Section>
    </div>
  );
}
