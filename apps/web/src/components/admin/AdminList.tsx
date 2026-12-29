import {plural} from '../../lib/format';
import {useAction} from '../../lib/toast';
import {LoadCell} from '../../lib/LoadError';
import type {AdminPage} from '@snake/shared';
import {FilterMenu, type Filter} from './FilterMenu';
import {ScopeFilter, type Scope} from './ScopeFilter';
import {useFilters, type Params} from '../../lib/admin';
import {useEffect, useState, type ReactNode} from 'react';
import {Cell, ListSection, PageHead, SearchField, useResource} from '@ex-operato/design-kit';

const TYPING_MS = 250;

type Row = {id: string};
type ListProps<T> = {load: (query: Params) => Promise<AdminPage<T>>; noun: string; row: (item: T) => ReactNode};

export function AdminList<T extends Row>(p: ListProps<T> & {title: string; scopes?: Scope[]; filters: Filter[]; action?: ReactNode}) {
  const {params, set} = useFilters();
  const applied = params.get('q') ?? '';
  const [text, setText] = useState(applied);
  useEffect(() => {
    if (text.trim() === applied) return;
    const t = setTimeout(() => set('q', text.trim()), TYPING_MS);
    return () => clearTimeout(t);
  }, [text, applied, set]);

  const query: Params = {};
  for (const key of ['q', ...(p.scopes ?? []), ...p.filters.map(f => f.key)]) query[key] = params.get(key) ?? undefined;
  const filtered = Object.values(query).some(Boolean);

  return (
    <>
      <PageHead title={p.title}>{p.action}</PageHead>
      <div className="admin-filters">
        <SearchField value={text} onInput={setText} placeholder={`Search ${p.noun}s`} label={`Search ${p.noun}s`} />
        <div className="admin-filter-row">
          {p.scopes?.map(s => (
            <ScopeFilter key={s} scope={s} value={params.get(s)} onChange={v => set(s, v)} />
          ))}
          {p.filters.map(f => (
            <FilterMenu key={f.key} filter={f} value={params.get(f.key)} onChange={v => set(f.key, v)} />
          ))}
        </div>
      </div>
      <Rows key={JSON.stringify(query)} load={p.load} noun={p.noun} row={p.row} query={query} filtered={filtered} />
    </>
  );
}

function Rows<T extends Row>(p: ListProps<T> & {query: Params; filtered: boolean}) {
  const {data, error, refetch} = useResource(() => p.load(p.query));
  const [more, setMore] = useState<T[]>([]);
  const {busy, run} = useAction();
  if (!data)
    return (
      <ListSection>
        <LoadCell what={`${p.noun}s`} error={error} onRetry={refetch} />
      </ListSection>
    );
  const items = [...data.items, ...more];
  const loadMore = () =>
    run(async () => {
      const next = await p.load({...p.query, offset: String(items.length)});
      setMore(prev => [...prev, ...next.items]);
    });
  return (
    <ListSection className="admin-list" title={plural(data.total, p.noun)}>
      {items.length ? items.map(p.row) : <Cell detail={p.filtered ? `No ${p.noun}s match these filters.` : `No ${p.noun}s yet.`} />}
      {items.length < data.total && (
        <Cell action disabled={busy} onClick={loadMore}>
          Load More
        </Cell>
      )}
    </ListSection>
  );
}
