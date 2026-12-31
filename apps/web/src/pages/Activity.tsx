import {useEffect} from 'react';
import {useLocation, useSearchParams} from 'wouter';
import {dashboardPath, expandSnakes, useHome} from '../lib/home';

export default function Activity() {
  const {showAll, collection} = useHome();
  const [params] = useSearchParams();
  const [, nav] = useLocation();
  const home = (!showAll && params.get('home')) || collection!;
  const snakes = params.get('snakes');
  const linked = params.get('view') ?? 'activity';
  const view = linked === 'full' ? 'overview' : linked;

  useEffect(() => {
    const ids = snakes?.split(',').filter(Boolean) ?? [];
    expandSnakes(ids);
    nav(`${dashboardPath(home, view)}${ids[0] ? `?snake=${ids[0]}` : ''}`, {replace: true});
  }, [home, snakes, view, nav]);

  return null;
}
