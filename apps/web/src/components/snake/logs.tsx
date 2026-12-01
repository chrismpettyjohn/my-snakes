import {api} from '../../lib/api';
import {dayKey} from '../../lib/date';
import {clock} from '../../lib/format';
import {LOG_STYLE} from '../../lib/art';
import {SwipeRow} from '../../lib/SwipeRow';
import type {SnakeLog} from '@snake/shared';
import {createAction} from '../../lib/action';
import {createMemo, createResource, createSignal, For, Show} from 'solid-js';

export function createLogs(p: {snakeId: () => string; from: () => Date; to: () => Date; keep?: (l: SnakeLog) => boolean}) {
  const range = createMemo(() => ({id: p.snakeId(), from: p.from().getTime(), to: p.to().getTime()}), undefined, {
    equals: (a, b) => a.id === b.id && a.from === b.from && a.to === b.to,
  });
  const [logs, {refetch}] = createResource(range, async ({id, from, to}) => {
    const q = new URLSearchParams({from: new Date(from).toISOString(), to: new Date(to).toISOString()});
    return {from, rows: await api<SnakeLog[]>(`/snakes/${id}/logs?${q}`)};
  });
  const loading = () => logs.latest?.from !== p.from().getTime();
  const byDay = createMemo(() => {
    const m = new Map<string, SnakeLog[]>();
    if (loading()) return m;
    for (const l of logs.latest!.rows) {
      if (p.keep && !p.keep(l)) continue;
      const k = dayKey(new Date(l.at));
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return m;
  });
  const on = (d: Date) => byDay().get(dayKey(d)) ?? [];
  return {
    loading,
    refetch,
    on,
    dots: (d: Date) => [...new Set(on(d).map(l => LOG_STYLE[l.type].color))],
    describe: (d: Date) => (on(d).length ? `${on(d).length} logged` : ''),
  };
}

export function LogRows(p: {snakeId: string; logs: SnakeLog[]; onDeleted: () => void}) {
  const [openId, setOpenId] = createSignal<string | null>(null);
  const del = createAction();
  const remove = (id: string) =>
    del.run(async () => {
      await api(`/snakes/${p.snakeId}/logs/${id}`, {method: 'DELETE'});
      setOpenId(null);
      p.onDeleted();
    });
  return (
    <>
      <For each={p.logs}>
        {l => (
          <SwipeRow open={openId() === l.id} onOpen={o => setOpenId(o ? l.id : null)} onDelete={() => void remove(l.id)} busy={del.busy()}>
            <LogLine log={l} />
          </SwipeRow>
        )}
      </For>
      <Show when={del.error()}>
        <div class="cell error">{del.error()}</div>
      </Show>
    </>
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
