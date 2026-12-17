import {useState} from 'react';
import {api, useRealtime} from '../../lib/client';
import type {BridgeLogLine, BridgeLogPage} from '@snake/shared';
import {Cell, ListSection, Sheet, useAction, useResource} from '@ex-operato/design-kit';

const page = (bridgeId: string, before?: string) =>
  api<BridgeLogPage>(`/bridge/bridges/${bridgeId}/logs${before ? `?before=${encodeURIComponent(before)}` : ''}`);

const stamp = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit'});

export function BridgeLogs(p: {bridgeId: string; title: string; onClose: () => void}) {
  const {data, loading, refetch} = useResource(p.bridgeId, id => page(id));
  const [older, setOlder] = useState<{items: BridgeLogLine[]; before: string | null} | null>(null);
  const {busy, error, run} = useAction();
  useRealtime('bridge-logs', e => {
    if (e.bridgeId === p.bridgeId) void refetch();
  });

  const latest = data?.items ?? [];
  const seen = new Set(latest.map(l => l.id));
  const lines = [...latest, ...(older?.items.filter(l => !seen.has(l.id)) ?? [])];
  const before = older ? older.before : (data?.before ?? null);

  const loadOlder = () =>
    before &&
    run(async () => {
      const next = await page(p.bridgeId, before);
      setOlder(prev => ({items: [...(prev?.items ?? []), ...next.items], before: next.before}));
    });

  return (
    <Sheet open title={`${p.title} Logs`} onClose={p.onClose} width={720}>
      {error && <p className="dk-error">{error}</p>}
      <ListSection foot="Newest first. Every line the bridge logged while it could reach MySnakes, including lines it held while offline.">
        {lines.length ? (
          <div className="bridge-log">
            {lines.map(l => (
              <div key={l.id} className="bridge-log-line">
                <time dateTime={l.at}>{stamp(l.at)}</time>
                <span>{l.message}</span>
              </div>
            ))}
          </div>
        ) : (
          <Cell
            title={
              <span className="muted">{loading ? 'Loading…' : 'No logs yet. Bridges on an older version start sending logs once they update.'}</span>
            }
          />
        )}
        {before && (
          <Cell action disabled={busy} onClick={loadOlder}>
            Load Older
          </Cell>
        )}
      </ListSection>
    </Sheet>
  );
}
