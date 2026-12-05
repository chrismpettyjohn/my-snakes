import {api} from '../../lib/api';
import {dayKey} from '../../lib/date';
import {clock} from '../../lib/format';
import {LOG_STYLE} from '../../lib/art';
import type {SnakeLog} from '@snake/shared';
import {CellContent, createAction, SwipeRow} from '@ex-operato/design-kit';
import {createMemo, createResource, createSignal, For, Show} from 'solid-js';

export function createLogs(p: {path: () => string; from: () => Date; to: () => Date; keep?: (l: SnakeLog) => boolean}) {
  const range = createMemo(() => ({path: p.path(), from: p.from().getTime(), to: p.to().getTime()}), undefined, {
    equals: (a, b) => a.path === b.path && a.from === b.from && a.to === b.to,
  });
  const [logs, {refetch}] = createResource(range, async ({path, from, to}) => {
    const q = new URLSearchParams({from: new Date(from).toISOString(), to: new Date(to).toISOString()});
    return {from, rows: await api<SnakeLog[]>(`${path}/logs?${q}`)};
  });
  const loading = () => logs.latest?.from !== p.from().getTime();
  const byDay = createMemo(() => {
    const m = new Map<number, SnakeLog[]>();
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

export function LogRows(p: {logs: SnakeLog[]; name?: (l: SnakeLog) => string | undefined; onDeleted: () => void}) {
  const [openId, setOpenId] = createSignal<string | null>(null);
  const del = createAction();
  const remove = (l: SnakeLog) =>
    del.run(async () => {
      await api(`/snakes/${l.snakeId}/logs/${l.id}`, {method: 'DELETE'});
      setOpenId(null);
      p.onDeleted();
    });
  return (
    <>
      <For each={p.logs}>
        {l => (
          <SwipeRow open={openId() === l.id} onOpen={o => setOpenId(o ? l.id : null)} onAction={() => void remove(l)} busy={del.busy()}>
            <LogLine log={l} name={p.name?.(l)} />
          </SwipeRow>
        )}
      </For>
      <Show when={del.error()}>
        <div class="dk-cell dk-error">{del.error()}</div>
      </Show>
    </>
  );
}

function LogLine(p: {log: SnakeLog; name?: string}) {
  const st = () => LOG_STYLE[p.log.type];
  const detail = () => [p.log.value != null ? `${p.log.value} g` : null, p.log.notes].filter(Boolean);
  return (
    <CellContent
      lead={
        <span class="log-ic" style={{'--c': st().color}}>
          {st().emoji}
        </span>
      }
      title={[st().label, ...detail()].join(' · ')}
      detail={p.name}
      value={clock(p.log.at)}
    />
  );
}
