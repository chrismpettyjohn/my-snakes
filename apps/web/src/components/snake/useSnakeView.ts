import {isView, VIEWS} from './Zones';
import {useLocation, useSearchParams} from 'wouter';
import {useStoredState} from '@ex-operato/design-kit';

export function useSnakeView() {
  const [params] = useSearchParams();
  const [, nav] = useLocation();
  const linked = params.get('view') ?? '';
  const [stored, setStored] = useStoredState('view', 'full', isView);
  const id = isView(linked) ? linked : stored;
  const index = VIEWS.findIndex(v => v.id === id);
  const view = VIEWS[index]!;
  const next = VIEWS[(index + 1) % VIEWS.length]!;

  const showNext = () => {
    setStored(next.id);
    if (linked) nav('/', {replace: true});
  };

  return {view, next, showNext};
}

export type SnakeView = ReturnType<typeof useSnakeView>;
