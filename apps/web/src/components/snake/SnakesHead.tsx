import type {SnakeView} from './useSnakeView';
import {CollectionTile} from '../../lib/icons';
import {cycleHome, useHome} from '../../lib/home';
import {Icon, Button, IconTile, PageHead} from '@ex-operato/design-kit';

export function SnakesHead(p: {view: SnakeView; hasSnakes: boolean; onOpenCollection: () => void; onAdd: () => void}) {
  const {current, showAll, next: nextHome} = useHome();
  const {view, next: nextView, showNext} = p.view;
  const next = nextHome === 'all' ? 'All collections' : nextHome?.name;
  return (
    <PageHead
      small
      lead={
        <button
          type="button"
          className="coll-btn"
          aria-label={next ? `Switch to ${next}` : 'Open collection'}
          title={next ? `Switch to ${next}` : 'Open collection'}
          onClick={() => (next ? cycleHome() : p.onOpenCollection())}
        >
          {showAll ? <IconTile color="gray">{Icon.grid()}</IconTile> : <CollectionTile icon={current?.icon} color={current?.color} />}
        </button>
      }
      title={
        <span className="coll-title">
          {showAll ? (
            <span>All collections</span>
          ) : (
            <button type="button" className="renamable" title="Open collection" onClick={p.onOpenCollection}>
              {current?.name ?? 'Your snakes'}
            </button>
          )}
        </span>
      }
      sub={p.hasSnakes && view.label}
    >
      {p.hasSnakes && (
        <Button
          variant="gray"
          round
          onClick={showNext}
          aria-label={`${view.label} view. Switch to ${nextView.label.toLowerCase()} view`}
          title={`${view.label} view`}
        >
          {view.icon()}
        </Button>
      )}
      {!showAll && (
        <Button round onClick={p.onAdd} aria-label="Add snake" title="Add snake">
          {Icon.plus()}
        </Button>
      )}
    </PageHead>
  );
}
