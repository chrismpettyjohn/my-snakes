import {api} from '../lib/api';
import {plural} from '../lib/format';
import {useRealtime} from '../lib/realtime';
import {useMemo, useRef, useState} from 'react';
import {EmptyScene, SnakePic} from '../lib/art';
import {CollectionTile, Icon} from '../lib/icons';
import type {Snake, SnakeStatus} from '@snake/shared';
import {QuickLog} from '../components/snake/QuickLog';
import {SnakeForm} from '../components/snake/SnakeForm';
import {SnakeSheet} from '../components/snake/SnakeSheet';
import {useReorder} from '../components/snake/useReorder';
import {VIEWS, Zones, isView} from '../components/snake/Zones';
import {ActivitySheet} from '../components/snake/ActivitySheet';
import {cycleHome, homeId, refetchHomes, useHome} from '../lib/home';
import {ZonePicker, type ZonePick} from '../components/snake/ZonePicker';
import {CollectionActivity} from '../components/snake/CollectionActivity';
import {CollectionIconPicker} from '../components/snake/CollectionIconPicker';
import {
  Button,
  Cell,
  EmptyState,
  FormSheet,
  formValue,
  IconTile,
  ListSection,
  PageHead,
  Sheet,
  StatusDot,
  storage,
  useResource,
  useStoredState,
} from '@ex-operato/design-kit';

const COLLAPSED_KEY = 'collapsed';
const NONE: (SnakeStatus & {homeId: string})[] = [];

const fromEach = async <T,>(ids: string, path: string) =>
  (await Promise.all(ids.split(',').map(id => api<T[]>(`/homes/${id}/${path}`).then(l => l.map(x => ({...x, homeId: id})))))).flat();

export default function Snakes() {
  const home = useHome();
  const {homes, showAll, current, isOwner} = home;
  const scope = showAll ? homes.map(h => h.id).join(',') : home.homeId;
  const statusRes = useResource(scope, ids => fromEach<SnakeStatus>(ids, 'status'));
  const snakesRes = useResource(scope, ids => fromEach<Snake>(ids, 'snakes'));
  const status = statusRes.data;
  const snakes = snakesRes.data;
  const refetchStatus = statusRes.refetch;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  useRealtime('status', e => {
    if (e.type === 'ready' || (scopeRef.current ?? '').split(',').includes(String(e.homeId))) void refetchStatus();
  });
  const refresh = () => {
    void refetchStatus();
    void snakesRes.refetch();
  };
  const byId = useMemo(() => new Map((snakes ?? []).map(a => [a.id, a])), [snakes]);
  const names = useMemo(() => new Map((snakes ?? []).map(a => [a.id, a.name])), [snakes]);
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
  const [view, setView] = useStoredState('view', 'full', isView);
  const viewIdx = VIEWS.findIndex(v => v.id === view);
  const nextView = VIEWS[(viewIdx + 1) % VIEWS.length]!;

  const rowsEl = useRef<HTMLDivElement>(null);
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

  const otherHomes = homes.filter(h => h.id !== home.homeId);
  async function move(snake: Snake, toId: string) {
    const to = otherHomes.find(h => h.id === toId);
    if (!to || !confirm(`Move ${snake.name} to ${to.name}?`)) return false;
    await api(`/snakes/${snake.id}/home`, {method: 'PUT', body: {homeId: to.id}});
    refresh();
    return true;
  }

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
              <span className="renamable" title="Open collection" onClick={() => setRenaming(true)}>
                {current?.name ?? 'Your snakes'}
              </span>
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
              <QuickLog snakeId={s.id} name={s.name} onLogged={() => void refetchStatus()} />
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
      <FormSheet
        open={renaming}
        title="Collection"
        onClose={() => setRenaming(false)}
        onSubmit={async e => {
          if (!isOwner) return setRenaming(false);
          await api(`/homes/${homeId()}`, {
            method: 'PUT',
            body: {name: formValue(e, 'name'), icon: formValue(e, 'icon'), color: formValue(e, 'color')},
          });
          await refetchHomes();
          setRenaming(false);
        }}
        after={
          <>
            {renaming && home.homeId && <CollectionActivity homeId={home.homeId} names={names} onChange={() => void refetchStatus()} />}
            <ListSection
              title={plural(snakes?.length ?? 0, 'Snake')}
              foot={otherHomes.length ? undefined : 'Create another collection in Settings to move snakes between them.'}
            >
              {snakes?.length ? (
                snakes.map(sn => (
                  <Cell key={sn.id} lead={<SnakePic s={sn} size={32} />} title={sn.name} detail={sn.species || 'Species not set'}>
                    {otherHomes.length > 0 && (
                      <select
                        aria-label={`Move ${sn.name} to another collection`}
                        defaultValue=""
                        onChange={e => {
                          const el = e.currentTarget;
                          move(sn, el.value).then(
                            ok => {
                              if (!ok) el.value = '';
                            },
                            (err: Error) => {
                              el.value = '';
                              alert(err.message);
                            },
                          );
                        }}
                      >
                        <option value="">Move to…</option>
                        {otherHomes.map(h => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </Cell>
                ))
              ) : (
                <Cell title={<span className="muted">No snakes yet</span>} />
              )}
            </ListSection>
          </>
        }
      >
        <CollectionIconPicker readOnly={!isOwner} name={current?.name} icon={current?.icon} color={current?.color} />
      </FormSheet>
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
