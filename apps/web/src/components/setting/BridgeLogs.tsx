import {useState} from 'react';
import {useAction} from '../../lib/toast';
import {LoadCell} from '../../lib/LoadError';
import {api, useRealtime} from '../../lib/client';
import {BRIDGE_LOG_LABEL, bridgeLogKinds, type BridgeLogKind, type BridgeLogLine, type BridgeLogPage} from '@snake/shared';
import {Cell, cx, Icon, ListSection, Menu, MenuItem, MenuLabel, MenuSeparator, Sheet, useResource, useStoredState} from '@ex-operato/design-kit';

type Filters = Partial<Record<BridgeLogKind, string>>;
const BRIDGE_FILTERS: Filters = {error: 'Errors', crash: 'Crashes', update: 'Updates'};
const ACTIVITY_FILTERS: Filters = {crash: 'Problems', update: 'Updates'};
const isFilter = (filters: Filters) => {
  const known = (v: string): v is string => v.split(',').every(k => !k || k in filters);
  return known;
};
const isBridgeFilter = isFilter(BRIDGE_FILTERS);
const isActivityFilter = isFilter(ACTIVITY_FILTERS);

const page = (path: string, kinds: string, before?: string) => {
  const q = new URLSearchParams();
  if (kinds) q.set('kinds', kinds);
  if (before) q.set('before', before);
  const qs = q.toString();
  return api<BridgeLogPage>(`${path}${qs ? `?${qs}` : ''}`);
};

const isCutoff = (v: string): v is string => /^\d*$/.test(v);

const stamp = (iso: string, second?: '2-digit') =>
  new Date(iso).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second});

export function BridgeLogs(p: {
  path: string;
  title: string;
  foot: string;
  empty: string;
  bridgeId?: string;
  activity?: boolean;
  onClose: () => void;
}) {
  const filters = p.activity ? ACTIVITY_FILTERS : BRIDGE_FILTERS;
  const options = Object.keys(filters) as BridgeLogKind[];
  const [stored, setStored] = useStoredState(
    p.activity ? 'herpstat-activity-kinds' : 'bridge-log-kinds',
    '',
    p.activity ? isActivityFilter : isBridgeFilter,
  );
  const kinds = bridgeLogKinds(stored);
  const toggle = (k: BridgeLogKind) => setStored(options.filter(o => (o === k ? !kinds.includes(o) : kinds.includes(o))).join(','));
  const summary = kinds.length ? kinds.map(k => filters[k]).join(', ') : 'All Events';
  const [cutoff, setCutoff] = useStoredState(`bridge-log-cleared:${p.path}`, '', isCutoff);
  const {run} = useAction();
  const clear = () =>
    run(async () => {
      const newest = (await page(p.path, '')).items[0];
      if (newest) setCutoff(newest.id);
    });

  return (
    <Sheet open title={p.title} onClose={p.onClose} width={720}>
      <ListSection
        className="bridge-log-section"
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
                {options.map(k => (
                  <MenuItem key={k} keepOpen checked={kinds.includes(k)} onSelect={() => toggle(k)}>
                    {filters[k]}
                  </MenuItem>
                ))}
                <MenuSeparator />
                <MenuItem danger onSelect={clear}>
                  Clear Log
                </MenuItem>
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
          activity={p.activity}
          cutoff={cutoff}
          empty={cutoff ? 'Log cleared. New events will show up here.' : kinds.length ? `No ${summary.toLowerCase()} logged.` : p.empty}
        />
      </ListSection>
    </Sheet>
  );
}

function LogLines(p: {path: string; kinds: string; bridgeId?: string; activity?: boolean; cutoff: string; empty: string}) {
  const {data, error, refetch} = useResource(`${p.path}|${p.kinds}`, () => page(p.path, p.kinds));
  const [older, setOlder] = useState<{items: BridgeLogLine[]; before: string | null} | null>(null);
  const {busy, run} = useAction();
  useRealtime('bridge-logs', e => {
    if (!p.bridgeId || e.bridgeId === p.bridgeId) void refetch();
  });

  const latest = data?.items ?? [];
  const seen = new Set(latest.map(l => l.id));
  const all = [...latest, ...(older?.items.filter(l => !seen.has(l.id)) ?? [])];
  const lines = p.cutoff ? all.filter(l => Number(l.id) > Number(p.cutoff)) : all;
  const reachedCutoff = lines.length < all.length;
  const before = reachedCutoff ? null : older ? older.before : (data?.before ?? null);

  const loadOlder = () =>
    before &&
    run(async () => {
      const next = await page(p.path, p.kinds, before);
      setOlder(prev => ({items: [...(prev?.items ?? []), ...next.items], before: next.before}));
    });

  return (
    <>
      {lines.length ? (
        <div className={cx('bridge-log', p.activity && 'plain')}>
          {lines.map(l => (
            <div key={l.id} className={cx('bridge-log-line', `kind-${l.kind}`)}>
              <time dateTime={l.at}>{stamp(l.at, p.activity ? undefined : '2-digit')}</time>
              {!p.activity && <span className="bridge-log-kind">{BRIDGE_LOG_LABEL[l.kind]}</span>}
              <span>{l.message}</span>
            </div>
          ))}
        </div>
      ) : data ? (
        <Cell title={<span className="muted">{p.empty}</span>} />
      ) : (
        <LoadCell what="the log" error={error} onRetry={refetch} />
      )}
      {before && (
        <Cell action disabled={busy} onClick={loadOlder}>
          Load Older
        </Cell>
      )}
    </>
  );
}
