import {useEffect} from 'react';
import {useLocation, useSearchParams} from 'wouter';
import {expandSnakes, selectAll, selectHome, useHome} from '../lib/home';

export default function Activity() {
  const {homes, showAll} = useHome();
  const [params] = useSearchParams();
  const [, nav] = useLocation();
  const home = params.get('home');
  const snakes = params.get('snakes');

  useEffect(() => {
    const ids = snakes?.split(',').filter(Boolean) ?? [];
    expandSnakes(ids);
    if (home === 'all') selectAll();
    else if (home && !showAll && homes.some(h => h.id === home)) selectHome(home);
    const to = new URLSearchParams({view: 'activity'});
    if (ids[0]) to.set('snake', ids[0]);
    nav(`/?${to}`, {replace: true});
  }, [home, snakes, homes, showAll, nav]);

  return null;
}
