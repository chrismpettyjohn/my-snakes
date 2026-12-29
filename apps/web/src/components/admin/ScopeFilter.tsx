import {useState} from 'react';
import {api} from '../../lib/client';
import {fetchPage} from '../../lib/admin';
import {LoadCell} from '../../lib/LoadError';
import type {AdminCollection, AdminRef, AdminUser} from '@snake/shared';
import {Cell, Icon, ListSection, SearchField, Sheet, useResource} from '@ex-operato/design-kit';

export type Scope = 'user' | 'collection' | 'snake';
const LABEL: Record<Scope, string> = {user: 'User', collection: 'Collection', snake: 'Snake'};

type Option = AdminRef & {detail: string};

const search: Record<'user' | 'collection', (q: string) => Promise<Option[]>> = {
  user: async q => (await fetchPage<AdminUser>('users', {q})).items.map(u => ({id: u.id, name: u.displayName, detail: u.email})),
  collection: async q =>
    (await fetchPage<AdminCollection>('collections', {q})).items.map(c => ({id: c.id, name: c.name, detail: c.members.map(m => m.name).join(', ')})),
};

function Picker(p: {scope: 'user' | 'collection'; onPick: (id: string) => void; onClose: () => void}) {
  const [q, setQ] = useState('');
  const {data, error, refetch} = useResource(`q:${q.trim()}`, () => search[p.scope](q.trim()));
  return (
    <Sheet open title={`Filter by ${LABEL[p.scope]}`} onClose={p.onClose}>
      <SearchField value={q} onInput={setQ} placeholder="Search" label={`Search ${p.scope}s`} />
      <ListSection>
        {!data ? (
          <LoadCell what={`${p.scope}s`} error={error} onRetry={refetch} />
        ) : data.length ? (
          data.map(o => <Cell key={o.id} title={o.name} detail={o.detail} onClick={() => p.onPick(o.id)} />)
        ) : (
          <Cell detail="No matches." />
        )}
      </ListSection>
    </Sheet>
  );
}

export function ScopeFilter(p: {scope: Scope; value: string | null; onChange: (v: string | undefined) => void}) {
  const {scope, value} = p;
  const [open, setOpen] = useState(false);
  const {data} = useResource(value, id => api<AdminRef>(`/admin/names/${scope}/${id}`).catch(() => null));
  if (value)
    return (
      <button type="button" className="log-filter on" aria-label={`Remove ${LABEL[scope]} filter`} onClick={() => p.onChange(undefined)}>
        {LABEL[scope]}: {data ? data.name : data === null ? 'Not found' : '…'}
        <span className="scope-clear">{Icon.close()}</span>
      </button>
    );
  if (scope === 'snake') return null;
  return (
    <>
      <button type="button" className="log-filter" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {LABEL[scope]}
        {Icon.chevron()}
      </button>
      {open && (
        <Picker
          scope={scope}
          onClose={() => setOpen(false)}
          onPick={id => {
            setOpen(false);
            p.onChange(id);
          }}
        />
      )}
    </>
  );
}
