import {api} from '../../lib/client';
import {dayKey} from '../../lib/date';
import {clock} from '../../lib/format';
import {useMemo, useState} from 'react';
import {LOG_STYLE} from '../../lib/art';
import type {SnakeLog} from '@snake/shared';
import {toastDone, useAction} from '../../lib/toast';
import {CellContent, SwipeRow, useResource, vars} from '@ex-operato/design-kit';

export function useLogs(p: {path: string; from: Date; to: Date; keep?: (l: SnakeLog) => boolean}) {
  const from = p.from.getTime();
  const to = p.to.getTime();
  const {
    data,
    error,
    loading: fetching,
    refetch,
  } = useResource(`${p.path}|${from}|${to}`, async key => {
    const [path, f, t] = key.split('|');
    const q = new URLSearchParams({from: new Date(Number(f)).toISOString(), to: new Date(Number(t)).toISOString()});
    return {from: Number(f), rows: await api<SnakeLog[]>(`${path}/logs?${q}`)};
  });
  const loading = data?.from !== from;
  const keep = p.keep;
  const byDay = useMemo(() => {
    const m = new Map<number, SnakeLog[]>();
    if (loading || !data) return m;
    for (const l of data.rows) {
      if (keep && !keep(l)) continue;
      const k = dayKey(new Date(l.at));
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return m;
  }, [data, loading, keep]);
  const on = (d: Date) => byDay.get(dayKey(d)) ?? [];
  return {
    loading,
    failed: loading && !fetching && !!error,
    refetch,
    on,
    dots: (d: Date) => [...new Set(on(d).map(l => LOG_STYLE[l.type].color))],
    describe: (d: Date) => (on(d).length ? `${on(d).length} logged` : ''),
  };
}

export function LogRows(p: {logs: SnakeLog[]; name?: (l: SnakeLog) => string | undefined; onDeleted: () => void}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const del = useAction();
  const remove = (l: SnakeLog) =>
    del.run(async () => {
      await api(`/snakes/${l.snakeId}/logs/${l.id}`, {method: 'DELETE'});
      toastDone('Activity deleted');
      setOpenId(null);
      p.onDeleted();
    });
  return (
    <>
      {p.logs.map(l => (
        <SwipeRow key={l.id} open={openId === l.id} onOpen={o => setOpenId(o ? l.id : null)} onAction={() => void remove(l)} busy={del.busy}>
          <LogLine log={l} name={p.name?.(l)} />
        </SwipeRow>
      ))}
    </>
  );
}

function LogLine(p: {log: SnakeLog; name?: string}) {
  const st = LOG_STYLE[p.log.type];
  const detail = [p.log.value != null ? `${p.log.value} g` : null, p.log.notes].filter(Boolean);
  return (
    <CellContent
      lead={
        <span className="log-ic" style={vars({'--c': st.color})}>
          {st.emoji}
        </span>
      }
      title={[st.label, ...detail].join(' · ')}
      detail={p.name}
      value={clock(p.log.at)}
    />
  );
}
