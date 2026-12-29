import {useMemo} from 'react';
import {useHome} from '../../lib/home';
import {sdk, useRealtime} from '../../lib/client';
import {useResource} from '@ex-operato/design-kit';

async function fromEachHome<T>(homeIds: string, load: (homeId: string) => Promise<T[]>) {
  const lists = await Promise.all(
    homeIds.split(',').map(async homeId => {
      const items = await load(homeId);
      return items.map(item => ({...item, homeId}));
    }),
  );
  return lists.flat();
}

export function useSnakes() {
  const {homes, homeId, showAll} = useHome();
  const scope = showAll ? homes.map(h => h.id).join(',') : homeId;
  const {data: status, error, loading, refetch: refetchStatus} = useResource(scope, ids => fromEachHome(ids, sdk.homes.status));
  const {data: snakes, refetch: refetchSnakes} = useResource(scope, ids => fromEachHome(ids, sdk.homes.snakes));
  const byId = useMemo(() => new Map((snakes ?? []).map(s => [s.id, s])), [snakes]);

  const refresh = () => {
    void refetchStatus();
    void refetchSnakes();
  };
  useRealtime('status', e => {
    if (e.type !== 'ready' && !(scope ?? '').split(',').includes(String(e.homeId))) return;
    if (e.type === 'ready' || e.edited) refresh();
    else void refetchStatus();
  });

  return {status, snakes, byId, error, loading, refetchStatus, refetchSnakes, refresh};
}
