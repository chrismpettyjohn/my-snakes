import {plural} from '../lib/format';
import {LoadError} from '../lib/LoadError';
import {api, useRealtime} from '../lib/client';
import {EmptyScene, SnakePic} from '../lib/art';
import {CollectionTile, Icon} from '../lib/icons';
import {useLocation, useSearchParams} from 'wouter';
import type {Snake, SnakeStatus} from '@snake/shared';
import {SnakeForm} from '../components/snake/SnakeForm';
import {SnakeSheet} from '../components/snake/SnakeSheet';
import {useReorder} from '../components/snake/useReorder';
import {useEffect, useMemo, useRef, useState} from 'react';
import {VIEWS, Zones, isView} from '../components/snake/Zones';
import {ActivitySheet} from '../components/snake/ActivitySheet';
import {QuickLog, WEIGHT_GROUP} from '../components/snake/QuickLog';
import {CollectionSheet} from '../components/snake/CollectionSheet';
import {COLLAPSED_KEY, cycleHome, homeId, useHome} from '../lib/home';
import {ZonePicker, type ZonePick} from '../components/snake/ZonePicker';
import {Button, EmptyState, IconTile, PageHead, Sheet, StatusDot, storage, useResource, useStoredState} from '@ex-operato/design-kit';

const NONE: (SnakeStatus & {homeId: string})[] = [];

const fromEach = async <T,>(ids: string, path: string) =>
  (await Promise.all(ids.split(',').map(id => api<T[]>(`/homes/${id}/${path}`).then(l => l.map(x => ({...x, homeId: id})))))).flat();

export default function Snakes() {
  const home = useHome();
  const {homes, showAll, current} = home;
  const scope = showAll ? homes.map(h => h.id).join(',') : home.homeId;
  const statusRes = useResource(scope, ids => fromEach<SnakeStatus>(ids, 'status'));
  const snakesRes = useResource(scope, ids => fromEach<Snake>(ids, 'snakes'));
  const status = statusRes.data;
  const snakes = snakesRes.data;
  const refetchStatus = statusRes.refetch;
  const refresh = () => {
    void refetchStatus();
    void snakesRes.refetch();
  };
  useRealtime('status', e => {
    if (e.type !== 'ready' && !(scope ?? '').split(',').includes(String(e.homeId))) return;
    if (e.type === 'ready' || e.edited) refresh();
    else void refetchStatus();
  });
  const byId = useMemo(() => new Map((snakes ?? []).map(a => [a.id, a])), [snakes]);
  const homeOf = (snakeId: string) => status?.find(s => s.id === snakeId)?.homeId;
  const homeName = (id: string) => homes.find(h => h.id === id)?.name;
  const next = home.next === 'all' ? 'All collections' : home.next?.name;

  const [openId, setOpenId] = useState<string | null>(null);
  const [activity, setActivity] = useState<{id: string; group: string} | null>(null);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [pick, setPickRaw] = useState<ZonePick | null>(null);
  const setPick = (p: ZonePick | null) => setPickRaw(p && {...p, homeId: homeOf(p.s.id), snake: byId.get(p.s.id)});

  const [collapsed, setCollapsed] = useState(() => new Set(storage.getJson<string[]>(COLLAPSED_KEY, [])));
  const toggle = (id: string) => {
    const next = new Set(collapsed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCollapsed(next);
    storage.setJson(COLLAPSED_KEY, [...next]);
  };
  const [params] = useSearchParams();
  const [, nav] = useLocation();
  const linkedView = params.get('view') ?? '';
  const linkedSnake = params.get('snake');
  const [storedView, setStoredView] = useStoredState('view', 'full', isView);
  const view = isView(linkedView) ? linkedView : storedView;
  const setView = (v: typeof view) => {
    setStoredView(v);
    if (linkedView) nav('/', {replace: true});
  };
  const viewIdx = VIEWS.findIndex(v => v.id === view);
  const nextView = VIEWS[(viewIdx + 1) % VIEWS.length]!;

  const rowsEl = useRef<HTMLDivElement>(null);
  const loaded = !!status;
  useEffect(() => {
    if (!loaded || !linkedSnake) return;
    rowsEl.current?.querySelector(`.snake-row[data-id="${CSS.escape(linkedSnake)}"]`)?.scrollIntoView({block: 'center'});
  }, [loaded, linkedSnake]);
  const reorder = useReorder({
    items: status ?? NONE,
    container: rowsEl,
    save: async ids => {
      await api(`/homes/${homeId()}/snakes/order`, {method: 'PUT', body: {ids}});
      await refetchStatus();
      void snakesRes.refetch();
    },
  });
  const focusRow = (id: string) => rowsEl.current?.querySelector<HTMLElement>(`.snake-row[data-id="${id}"] .snake-toggle`)?.focus();

  const alerting = status?.filter(s => s.alerts.length).length ?? 0;
  const summary = status?.length ? (
    <>
      {plural(status.length, 'snake')} · {alerting ? `${alerting} need${alerting === 1 ? 's' : ''} attention` : 'all good'}
    </>
  ) : undefined;

  return (
    <>
      <PageHead
        small
        sub={summary}
        lead={
          <button
            type="button"
            className="coll-btn"
            aria-label={next ? `Switch to ${next}` : 'Open collection'}
            title={next ? `Switch to ${next}` : 'Open collection'}
            onClick={() => (next ? cycleHome() : setRenaming(true))}
          >
            {showAll ? <IconTile color="gray">{Icon.grid()}</IconTile> : <CollectionTile icon={current?.icon} color={current?.color} />}
          </button>
        }
        title={
          <span className="coll-title">
            {showAll ? (
              <span>All collections</span>
            ) : (
              <button type="button" className="renamable" title="Open collection" onClick={() => setRenaming(true)}>
                {current?.name ?? 'Your snakes'}
              </button>
            )}
            {!!status?.length && <StatusDot size="lg" tone={alerting ? 'bad' : 'ok'} label={alerting ? 'Needs attention' : 'All good'} />}
          </span>
        }
      >
        {!!status?.length && (
          <Button
            variant="gray"
            round
            onClick={() => setView(nextView.id)}
            aria-label={`${VIEWS[viewIdx]!.label} view. Switch to ${nextView.label.toLowerCase()} view`}
            title={`${VIEWS[viewIdx]!.label} view`}
          >
            {VIEWS[viewIdx]!.icon()}
          </Button>
        )}
        {!showAll && (
          <Button round onClick={() => setAdding(true)} aria-label="Add snake" title="Add snake">
            {Icon.plus()}
          </Button>
        )}
      </PageHead>

      {!status && !!statusRes.error && <LoadError title="Couldn't load your snakes" busy={statusRes.loading} onRetry={async () => refresh()} />}

      {status?.length === 0 && !showAll && (
        <EmptyState art={<EmptyScene />} title="Add your first snake" action={<Button onClick={() => setAdding(true)}>Add snake</Button>}>
          Give it a name, then link its hot side, cold side, basking and RHP sensors in <a href="/settings">Settings</a>.
        </EmptyState>
      )}

      <div className={`rows ${view}`} ref={rowsEl}>
        {reorder.rows.map(s => (
          <section
            key={s.id}
            data-id={s.id}
            className={`snake-row ${s.alerts.length ? 'alerting' : ''} ${reorder.dragId === s.id ? 'dragging' : ''}`}
          >
            <div
              className={`snake-head ${collapsed.has(s.id) ? 'collapsed' : ''}`}
              onPointerDown={e => !showAll && reorder.press(e, s.id)}
              onContextMenu={e => reorder.dragId && e.preventDefault()}
            >
              <button type="button" className="snake-open" aria-label={`Open ${s.name}`} onClick={() => !reorder.wasDragged() && setOpenId(s.id)}>
                <SnakePic s={s} size={44} sad={s.alerts.length > 0} />
              </button>
              <button
                type="button"
                className="snake-toggle"
                aria-expanded={!collapsed.has(s.id)}
                aria-keyshortcuts={showAll ? undefined : 'ArrowUp ArrowDown'}
                onClick={e => {
                  if (reorder.wasDragged()) return;
                  if ((e.target as Element).closest('.name')) setOpenId(s.id);
                  else toggle(s.id);
                }}
                onKeyDown={e => !showAll && reorder.keyMove(e, s.id, focusRow)}
              >
                <span className="snake-name">
                  <span className="name">{s.name}</span>
                </span>
                <span className="sub">
                  {s.species || 'Species not set'}
                  {showAll && <> · {homeName(s.homeId)}</>}
                </span>
              </button>
              <QuickLog
                snakeId={s.id}
                name={s.name}
                onLogged={() => void refetchStatus()}
                onWeigh={() => setActivity({id: s.id, group: WEIGHT_GROUP})}
              />
            </div>
            {!collapsed.has(s.id) && (
              <Zones
                s={s}
                snake={byId.get(s.id)}
                view={view}
                onPick={role => setPick({s, role})}
                onOpen={() => setOpenId(s.id)}
                onActivity={group => setActivity({id: s.id, group})}
              />
            )}
          </section>
        ))}
      </div>

      <SnakeSheet
        status={status?.find(s => s.id === openId)}
        snake={openId ? byId.get(openId) : undefined}
        onClose={() => setOpenId(null)}
        onChange={refresh}
        onPick={(s, role) => setPick({s, role})}
      />
      <ActivitySheet
        snake={status?.find(s => s.id === activity?.id)}
        group={activity?.group}
        onClose={() => setActivity(null)}
        onChange={() => void refetchStatus()}
      />
      <ZonePicker pick={pick} onClose={() => setPick(null)} onChange={refresh} />
      <CollectionSheet
        open={renaming}
        snakes={snakes ?? []}
        onClose={() => setRenaming(false)}
        onMoved={refresh}
        onLogChange={() => void refetchStatus()}
      />
      <Sheet open={adding} onClose={() => setAdding(false)} title="New Snake">
        <SnakeForm
          onDone={() => {
            setAdding(false);
            refresh();
          }}
        />
      </Sheet>
    </>
  );
}
