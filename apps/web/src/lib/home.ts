import {create} from 'zustand';
import type {Home} from '@snake/shared';
import {STORAGE_PREFIX} from './acting';
import {sdk, token, useAuth} from './client';
import {createResourceStore, storage} from '@ex-operato/design-kit';

const SELECTED_KEY = `${STORAGE_PREFIX}.home`;
const ALL_KEY = `${STORAGE_PREFIX}.home.all`;
export const ALL = 'all';
export const COLLAPSED_KEY = 'collapsed';

const homes = createResourceStore(sdk.homes.list, {key: token, watch: [useAuth]});
export const refetchHomes = homes.load;
export const useHomesFailed = () => homes(s => !!s.error && !s.data);
export const useHomesLoading = () => homes(s => s.loading);

const useSelection = create<{selected: string; all: boolean}>(() => ({
  selected: storage.get(SELECTED_KEY) ?? '',
  all: storage.get(ALL_KEY) === '1',
}));

type HomeView = {
  homes: Home[];
  homeId: string | null;
  current: Home | undefined;
  isOwner: boolean;
  showAll: boolean;
  collection: string | null;
  next: {id: string; name: string} | undefined;
};

function view(list: Home[], selected: string, all: boolean): HomeView {
  const homeId = list.find(h => h.id === selected)?.id ?? list[0]?.id ?? null;
  const current = list.find(h => h.id === homeId);
  const showAll = all && list.length > 1;
  let next: HomeView['next'];
  if (list.length >= 2) {
    const i = list.findIndex(h => h.id === homeId);
    next = showAll ? list[0] : i === list.length - 1 ? {id: ALL, name: 'All collections'} : list[i + 1];
  }
  return {homes: list, homeId, current, isOwner: current?.role === 'owner', showAll, collection: showAll ? ALL : homeId, next};
}

const snapshot = () => {
  const {selected, all} = useSelection.getState();
  return view(homes.getState().data ?? [], selected, all);
};

export function currentHomeId() {
  const {homeId} = snapshot();
  if (!homeId) throw new Error('Choose a collection first.');
  return homeId;
}

export function useHome(): HomeView {
  const list = homes(s => s.data);
  const {selected, all} = useSelection();
  return view(list ?? [], selected, all);
}

export function selectHome(id: string) {
  storage.set(ALL_KEY, null);
  storage.set(SELECTED_KEY, id);
  useSelection.setState({selected: id, all: false});
}

export function selectCollection(id: string) {
  if (id !== ALL) return selectHome(id);
  storage.set(ALL_KEY, '1');
  useSelection.setState({all: true});
}

export const dashboardPath = (collection: string, view: string) => `/dashboard/${collection}/${view}`;

export function expandSnakes(ids: string[]) {
  const collapsed = storage.getJson<string[]>(COLLAPSED_KEY, []);
  storage.setJson(
    COLLAPSED_KEY,
    collapsed.filter(id => !ids.includes(id)),
  );
}
