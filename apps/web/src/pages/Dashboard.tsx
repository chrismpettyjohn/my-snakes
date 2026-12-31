import {Snakes} from './Snakes';
import {useLayoutEffect} from 'react';
import {isView} from '../components/snake/Zones';
import {useStoredState} from '@ex-operato/design-kit';
import {Redirect, useLocation, useSearch} from 'wouter';
import {ALL, dashboardPath, selectCollection, useHome} from '../lib/home';

export default function Dashboard({collection = '', view = ''}: {collection?: string; view?: string}) {
  const {homes, collection: selected} = useHome();
  const [, nav] = useLocation();
  const search = useSearch();
  const [lastView, setLastView] = useStoredState('view', 'overview', isView);
  const exists = collection === ALL ? homes.length > 1 : homes.some(h => h.id === collection);

  useLayoutEffect(() => {
    if (exists && collection !== selected) selectCollection(collection);
  }, [exists, collection, selected]);

  if (!exists || !isView(view)) {
    const to = dashboardPath(exists ? collection : selected!, isView(view) ? view : lastView);
    return <Redirect to={search ? `${to}?${search}` : to} replace />;
  }
  if (collection !== selected) return null;
  return (
    <Snakes
      view={view}
      onView={next => {
        setLastView(next);
        nav(dashboardPath(collection, next), {replace: true});
      }}
      onCollection={id => nav(dashboardPath(id, view), {replace: true})}
    />
  );
}
