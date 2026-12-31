import {sdk} from '../lib/client';
import {EmptyScene} from '../lib/art';
import {LoadError} from '../lib/LoadError';
import {useEffect, useRef, useState} from 'react';
import {currentHomeId, useHome} from '../lib/home';
import {useLocation, useSearchParams} from 'wouter';
import type {View} from '../components/snake/Zones';
import {SnakeRow} from '../components/snake/SnakeRow';
import {SnakeForm} from '../components/snake/SnakeForm';
import {useSnakes} from '../components/snake/useSnakes';
import {SnakesHead} from '../components/snake/SnakesHead';
import {useReorder} from '../components/snake/useReorder';
import {ZonePicker} from '../components/snake/ZonePicker';
import {useCollapsed} from '../components/snake/useCollapsed';
import {ActivitySheet} from '../components/snake/ActivitySheet';
import type {ZonePick} from '../components/snake/useSensorLink';
import {Button, EmptyState, Sheet} from '@ex-operato/design-kit';
import {CollectionSheet} from '../components/snake/CollectionSheet';

const NONE: NonNullable<ReturnType<typeof useSnakes>['status']> = [];

export function Snakes({view, onView, onCollection}: {view: View; onView: (view: View) => void; onCollection: (id: string) => void}) {
  const {homes, showAll} = useHome();
  const {status, snakes, byId, error, loading, refetchStatus, refetchSnakes, refresh} = useSnakes();
  const {isCollapsed, toggle} = useCollapsed();

  const [activity, setActivity] = useState<{id: string; group: string} | null>(null);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [pick, setPick] = useState<ZonePick | null>(null);
  const pickZone = ({s, role}: Pick<ZonePick, 's' | 'role'>) =>
    setPick({s, role, homeId: status?.find(x => x.id === s.id)?.homeId, snake: byId.get(s.id)});

  const rowsEl = useRef<HTMLDivElement>(null);
  const [, nav] = useLocation();
  const [params, setParams] = useSearchParams();
  const linkedSnake = params.get('snake');
  const loaded = !!status;
  useEffect(() => {
    if (!loaded || !linkedSnake) return;
    rowsEl.current?.querySelector(`.snake-row[data-id="${CSS.escape(linkedSnake)}"]`)?.scrollIntoView({block: 'center'});
  }, [loaded, linkedSnake]);
  const reorder = useReorder({
    items: status ?? NONE,
    container: rowsEl,
    save: async ids => {
      await sdk.homes.reorderSnakes(currentHomeId(), {ids});
      await refetchStatus();
      void refetchSnakes();
    },
  });
  const openSnake = (id: string, page = '') => {
    setParams(
      prev => {
        prev.set('snake', id);
        return prev;
      },
      {replace: true},
    );
    nav(`/snakes/${id}${page}`);
  };
  const focusRow = (id: string) => rowsEl.current?.querySelector<HTMLElement>(`.snake-row[data-id="${id}"] .snake-toggle`)?.focus();

  return (
    <>
      <SnakesHead
        view={view}
        onView={onView}
        onCollection={onCollection}
        hasSnakes={!!status?.length}
        onOpenCollection={() => setRenaming(true)}
        onAdd={() => setAdding(true)}
      />

      {!status && !!error && <LoadError title="Couldn't load your snakes" busy={loading} onRetry={async () => refresh()} />}

      {status?.length === 0 && !showAll && (
        <EmptyState art={<EmptyScene />} title="Add your first snake" action={<Button onClick={() => setAdding(true)}>Add snake</Button>}>
          Give it a name, then link its hot side, cold side, basking and RHP sensors in <a href="/settings">Settings</a>.
        </EmptyState>
      )}

      <div className={`rows ${view}-view`} ref={rowsEl}>
        {reorder.rows.map(s => (
          <SnakeRow
            key={s.id}
            s={s}
            view={view}
            homeName={homes.find(h => h.id === s.homeId)?.name}
            collapsed={isCollapsed(s.id)}
            movable={!showAll}
            reorder={reorder}
            onMoved={focusRow}
            onToggle={() => toggle(s.id)}
            onLogged={() => void refetchStatus()}
            onOpen={() => openSnake(s.id)}
            onEdit={() => openSnake(s.id, '/edit')}
            onPick={role => pickZone({s, role})}
            onActivity={group => setActivity({id: s.id, group})}
          />
        ))}
      </div>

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
