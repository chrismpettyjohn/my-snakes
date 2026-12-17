import {useState} from 'react';
import {api, useRealtime} from '../../lib/client';
import {BRIDGE_LOG_LABEL, BridgeLogKind, bridgeLogKinds, isBridgeLogKinds, type BridgeLogLine, type BridgeLogPage} from '@snake/shared';
import {Cell, cx, Icon, ListSection, Menu, MenuItem, MenuLabel, Sheet, useAction, useResource, useStoredState} from '@ex-operato/design-kit';

const KINDS = BridgeLogKind.options;
const tag = (k: BridgeLogKind) => (k === 'crash' ? 'Crash' : BRIDGE_LOG_LABEL[k]);

const page = (path: string, kinds: string, before?: string) => {
  const q = new URLSearchParams();
  if (kinds) q.set('kinds', kinds);
  if (before) q.set('before', before);
  const qs = q.toString();
  return api<BridgeLogPage>(`${path}${qs ? `?${qs}` : ''}`);
};

const stamp = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit'});

export function BridgeLogs(p: {path: string; title: string; foot: string; empty: string; bridgeId?: string; onClose: () => void}) {
  const [stored, setStored] = useStoredState('bridge-log-kinds', '', isBridgeLogKinds);
  const kinds = bridgeLogKinds(stored);
  const toggle = (k: BridgeLogKind) => setStored(KINDS.filter(o => (o === k ? !kinds.includes(o) : kinds.includes(o))).join(','));
  const summary = kinds.length ? kinds.map(k => BRIDGE_LOG_LABEL[k]).join(', ') : 'All Events';

  return (
    <Sheet open title={p.title} onClose={p.onClose} width={720}>
      <ListSection
        title={
          <>
            <span>Events</span>
            <span className="activity-tools">
              <Menu
                align="end"
                minWidth={200}
                trigger={t => (
                  <button
                    type="button"
                    className={cx('log-filter', kinds.length > 0 && 'on')}
                    aria-haspopup="menu"
                    aria-expanded={t.open}
                    onClick={t.toggle}
                  >
                    {summary}
                    {Icon.chevron()}
                  </button>
                )}
              >
                <MenuLabel>Show</MenuLabel>
                <MenuItem keepOpen checked={!kinds.length} onSelect={() => setStored('')}>
                  All Events
                </MenuItem>
                {KINDS.map(k => (
                  <MenuItem key={k} keepOpen checked={kinds.includes(k)} onSelect={() => toggle(k)}>
                    {BRIDGE_LOG_LABEL[k]}
                  </MenuItem>
                ))}
              </Menu>
            </span>
          </>
        }
        foot={p.foot}
      >
        <LogLines
          key={stored}
          path={p.path}
          kinds={stored}
          bridgeId={p.bridgeId}
          empty={kinds.length ? `No ${summary.toLowerCase()} logged.` : p.empty}
        />
      </ListSection>
    </Sheet>
  );
}

function LogLines(p: {path: string; kinds: string; bridgeId?: string; empty: string}) {
  const {data, loading, refetch} = useResource(`${p.path}|${p.kinds}`, () => page(p.path, p.kinds));
  const [older, setOlder] = useState<{items: BridgeLogLine[]; before: string | null} | null>(null);
  const {busy, error, run} = useAction();
  useRealtime('bridge-logs', e => {
    if (!p.bridgeId || e.bridgeId === p.bridgeId) void refetch();
  });

  const latest = data?.items ?? [];
  const seen = new Set(latest.map(l => l.id));
  const lines = [...latest, ...(older?.items.filter(l => !seen.has(l.id)) ?? [])];
  const before = older ? older.before : (data?.before ?? null);

  const loadOlder = () =>
    before &&
    run(async () => {
      const next = await page(p.path, p.kinds, before);
      setOlder(prev => ({items: [...(prev?.items ?? []), ...next.items], before: next.before}));
    });

  return (
    <>
      {error && <div className="dk-cell dk-error">{error}</div>}
      {lines.length ? (
        <div className="bridge-log">
          {lines.map(l => (
            <div key={l.id} className={cx('bridge-log-line', `kind-${l.kind}`)}>
              <time dateTime={l.at}>{stamp(l.at)}</time>
              <span className="bridge-log-kind">{tag(l.kind)}</span>
              <span>{l.message}</span>
            </div>
          ))}
        </div>
      ) : (
        <Cell title={<span className="muted">{loading ? 'Loading…' : p.empty}</span>} />
      )}
      {before && (
        <Cell action disabled={busy} onClick={loadOlder}>
          Load Older
        </Cell>
      )}
    </>
  );
}
