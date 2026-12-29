import {useState} from 'react';
import {COLLAPSED_KEY} from '../../lib/home';
import {storage} from '@ex-operato/design-kit';

export function useCollapsed() {
  const [collapsed, setCollapsed] = useState(() => new Set(storage.getJson<string[]>(COLLAPSED_KEY, [])));
  const toggle = (id: string) => {
    const next = new Set(collapsed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCollapsed(next);
    storage.setJson(COLLAPSED_KEY, [...next]);
  };

  return {isCollapsed: (id: string) => collapsed.has(id), toggle};
}
