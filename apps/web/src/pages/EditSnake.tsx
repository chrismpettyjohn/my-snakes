import {api} from '../lib/client';
import {useLocation} from 'wouter';
import type {Snake} from '@snake/shared';
import {LoadError} from '../lib/LoadError';
import {SnakeForm} from '../components/snake/SnakeForm';
import {Icon, useResource} from '@ex-operato/design-kit';
import {useEffect, useEffectEvent, useLayoutEffect, useRef, useState} from 'react';

const DISCARD = 'Discard your changes?';

function useLeaveGuard(dirty: boolean) {
  const [armed, setArmed] = useState(false);
  if (dirty && !armed) setArmed(true);
  const leaving = useRef<(() => void) | null>(null);

  const onBack = useEffectEvent(() => {
    if (leaving.current) return leaving.current();
    if (dirty && !confirm(DISCARD)) return history.pushState(null, '', window.location.href);
    leaving.current = () => {};
    history.back();
  });
  useLayoutEffect(() => {
    if (!armed) return;
    history.pushState(null, '', window.location.href);
    const listener = () => onBack();
    window.addEventListener('popstate', listener);
    return () => window.removeEventListener('popstate', listener);
  }, [armed]);

  useEffect(() => {
    if (!dirty) return;
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest('a[href]') || confirm(DISCARD)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [dirty]);

  return (go: () => void) => {
    if (!armed) return go();
    leaving.current = go;
    history.back();
  };
}

export default function EditSnake(p: {id: string}) {
  const {data, error, loading, refetch} = useResource(p.id, id => api<Snake>(`/snakes/${id}`));
  const [dirty, setDirty] = useState(false);
  const [, nav] = useLocation();
  const back = `/?snake=${p.id}`;
  const leave = useLeaveGuard(dirty);
  if (!data) return error ? <LoadError title="Couldn't load this snake" busy={loading} onRetry={refetch} back /> : null;
  return (
    <div className="edit-snake">
      <header className="edit-head">
        <a className="edit-back" href={back} aria-label={`Back to ${data.name}`}>
          {Icon.chevron()}
        </a>
        <h1>Editing {data.name}</h1>
      </header>
      <SnakeForm snake={data} onDirty={setDirty} onDone={deleted => (deleted ? leave(() => nav('/', {replace: true})) : void refetch())} />
    </div>
  );
}
