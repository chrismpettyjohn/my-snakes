import {sdk} from '../lib/client';
import {useLocation} from 'wouter';
import {PageBar} from '../components/snake/PageBar';
import {SnakeForm} from '../components/snake/SnakeForm';
import {useResource, LoadError, confirmAction} from '@ex-operato/design-kit';
import {useEffect, useEffectEvent, useLayoutEffect, useRef, useState} from 'react';

const discard = () => confirmAction({message: 'Discard your changes?', action: 'Discard'});

function useLeaveGuard(dirty: boolean) {
  const [, nav] = useLocation();
  const [armed, setArmed] = useState(false);
  if (dirty && !armed) setArmed(true);
  const leaving = useRef<(() => void) | null>(null);

  const leaveBack = () => {
    leaving.current = () => {};
    history.back();
  };
  const onBack = useEffectEvent(() => {
    if (leaving.current) return leaving.current();
    if (!dirty) return leaveBack();
    history.pushState(null, '', window.location.href);
    void discard().then(yes => {
      if (!yes) return;
      leaving.current = leaveBack;
      history.back();
    });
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
      const link = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
      if (!link || link.origin !== window.location.origin || link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      void discard().then(yes => yes && nav(link.pathname + link.search + link.hash));
    };
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [dirty, nav]);

  return (go: () => void) => {
    if (!armed) return go();
    leaving.current = go;
    history.back();
  };
}

export default function EditSnake(p: {id: string}) {
  const {data, error, loading, refetch} = useResource(p.id, sdk.snakes.get);
  const [dirty, setDirty] = useState(false);
  const [, nav] = useLocation();
  const leave = useLeaveGuard(dirty);
  if (!data)
    return error ? (
      <LoadError title="Couldn't load this snake" busy={loading} onRetry={refetch}>
        <a href="/dashboard">Back to snakes</a>
      </LoadError>
    ) : null;
  return (
    <div className="edit-snake">
      <PageBar back={`/snakes/${p.id}`} backLabel={`Back to ${data.name}`} title={`Editing ${data.name}`} />
      <SnakeForm snake={data} onDirty={setDirty} onDone={deleted => (deleted ? leave(() => nav('/dashboard', {replace: true})) : void refetch())} />
    </div>
  );
}
