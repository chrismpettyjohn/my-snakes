import {api, token} from './api';
import type {Home} from '@snake/shared';
import {createResource, createRoot} from 'solid-js';
import {createStoredSignal} from '@ex-operato/design-kit';

const [selected, setSelected] = createStoredSignal<string>('snake.home', '');
const [all, setAll] = createStoredSignal<string>('snake.home.all', '');

export const [homes, {refetch: refetchHomes}] = createRoot(() => createResource(token, () => api<Home[]>('/homes')));

export const homeId = () => {
  const list = homes() ?? [];
  return list.find(h => h.id === selected())?.id ?? list[0]?.id ?? null;
};
export const currentHome = () => homes()?.find(h => h.id === homeId());
export const isOwner = () => currentHome()?.role === 'owner';

export const showAll = () => all() === '1' && (homes()?.length ?? 0) > 1;

export const selectHome = (id: string) => {
  setAll('');
  setSelected(id);
};
export const selectAll = () => setAll('1');

export const nextHome = (): {id: string; name: string} | 'all' | undefined => {
  const list = homes() ?? [];
  if (list.length < 2) return undefined;
  if (showAll()) return list[0];
  const i = list.findIndex(h => h.id === homeId());
  return i === list.length - 1 ? 'all' : list[i + 1];
};
export const cycleHome = () => {
  const n = nextHome();
  if (n === 'all') selectAll();
  else if (n) selectHome(n.id);
};
