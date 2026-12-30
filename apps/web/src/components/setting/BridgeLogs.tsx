import {useState} from 'react';
import {useAction} from '../../lib/toast';
import {LoadCell} from '../../lib/LoadError';
import {sdk, useRealtime} from '../../lib/client';
import {BRIDGE_LOG_LABEL, bridgeLogKinds, type BridgeLogKind, type BridgeLogPage} from '@snake/shared';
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

type LogSource = {source: 'bridges' | 'devices'; id: string};

const isCutoff = (v: string): v is string => /^\d*$/.test(v);

const stamp = (iso: string, second?: '2-digit') =>
  new Date(iso).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second});

export function BridgeLogs(p: LogSource & {title: string; foot: string; empty: string; onClose: () => void}) {
  const activity = p.source === 'devices';
  const filters = activity ? ACTIVITY_FILTERS : BRIDGE_FILTERS;
  const options = Object.keys(filters) as BridgeLogKind[];
  const [stored, setStored] = useStoredState(
    activity ? 'herpstat-activity-kinds' : 'bridge-log-kinds',
    '',
    activity ? isActivityFilter : isBridgeFilter,
  );
  const kinds = bridgeLogKinds(stored);
  const toggle = (k: BridgeLogKind) => setStored(options.filter(o => (o === k ? !kinds.includes(o) : kinds.includes(o))).join(','));
  const summary = kinds.length ? kinds.map(k => filters[k]).join(', ') : 'All Events';
  const [cutoff, setCutoff] = useStoredState(`bridge-log-cleared:/bridge/${p.source}/${p.id}/logs`, '', isCutoff);
  const {run} = useAction();
  const clear = () =>
    run(async () => {
      const newest = (await sdk[p.source].logs(p.id, {})).items[0];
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
          source={p.source}
          id={p.id}
          kinds={stored}
          cutoff={cutoff}
          empty={cutoff ? 'Log cleared. New events will show up here.' : kinds.length ? `No ${summary.toLowerCase()} logged.` : p.empty}
        />
      </ListSection>
    </Sheet>
  );
}

function LogLines(p: LogSource & {kinds: string; cutoff: string; empty: string}) {
  const activity = p.source === 'devices';
  const load = (before?: string) => sdk[p.source].logs(p.id, {kinds: p.kinds, before});
  const {data, error, refetch} = useResource({source: p.source, id: p.id, kinds: p.kinds}, () => load());
  const [older, setOlder] = useState<BridgeLogPage | null>(null);
  const {busy, run} = useAction();
  useRealtime('bridge-logs', e => {
    if (activity || e.bridgeId === p.id) void refetch();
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
      const next = await load(before);
      setOlder(prev => ({items: [...(prev?.items ?? latest), ...next.items], before: next.before}));
    });

  return (
    <>
      {lines.length ? (
        <div className={cx('bridge-log', activity && 'plain')}>
          {lines.map(l => (
            <div key={l.id} className={cx('bridge-log-line', `kind-${l.kind}`)}>
              <time dateTime={l.at}>{stamp(l.at, activity ? undefined : '2-digit')}</time>
              {!activity && <span className="bridge-log-kind">{BRIDGE_LOG_LABEL[l.kind]}</span>}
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
