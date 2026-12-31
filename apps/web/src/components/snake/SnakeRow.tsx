import {Zones} from './Zones';
import {SnakePic} from '../../lib/art';
import type {ComponentProps} from 'react';
import {Badge} from '@ex-operato/design-kit';
import type {useReorder} from './useReorder';
import {QuickLog, WEIGHT_GROUP} from './QuickLog';
import {weighHealth, type SnakeStatus} from '@snake/shared';

type ZonesProps = ComponentProps<typeof Zones>;

export function SnakeRow(p: {
  s: SnakeStatus;
  view: ZonesProps['view'];
  homeName?: string;
  collapsed: boolean;
  movable: boolean;
  reorder: ReturnType<typeof useReorder>;
  onMoved: (id: string) => void;
  onToggle: () => void;
  onLogged: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onPick: ZonesProps['onPick'];
  onActivity: (group: string) => void;
}) {
  const {s, collapsed, movable, reorder} = p;
  const weighed = weighHealth(s.weight);
  return (
    <section data-id={s.id} className={`snake-row ${s.alerts.length ? 'alerting' : ''} ${reorder.dragId === s.id ? 'dragging' : ''}`}>
      <div
        className={`snake-head ${collapsed ? 'collapsed' : ''}`}
        onPointerDown={e => movable && reorder.press(e, s.id)}
        onContextMenu={e => reorder.dragId && e.preventDefault()}
      >
        <button type="button" className="snake-open" aria-label={`Open ${s.name}`} onClick={() => !reorder.wasDragged() && p.onOpen()}>
          <SnakePic s={s} size={44} sad={s.alerts.length > 0} />
        </button>
        <button
          type="button"
          className="snake-toggle"
          aria-expanded={!collapsed}
          aria-keyshortcuts={movable ? 'ArrowUp ArrowDown' : undefined}
          onClick={e => {
            if (reorder.wasDragged()) return;
            const target = e.target as Element;
            if (target.closest('.name')) p.onOpen();
            else if (target.closest('.dk-badge')) p.onActivity(WEIGHT_GROUP);
            else p.onToggle();
          }}
          onKeyDown={e => movable && reorder.keyMove(e, s.id, p.onMoved)}
        >
          <span className="snake-name">
            <span className="name">{s.name}</span>
            <Badge tone={weighed === 'ok' ? 'neutral' : weighed}>{s.weight ? `${s.weight.grams} g` : 'No weight'}</Badge>
          </span>
          {!movable && <span className="sub">{p.homeName}</span>}
        </button>
        <QuickLog snakeId={s.id} name={s.name} onLogged={p.onLogged} onWeigh={() => p.onActivity(WEIGHT_GROUP)} onEdit={p.onEdit} />
      </div>
      {!collapsed && <Zones s={s} view={p.view} onPick={p.onPick} onActivity={p.onActivity} />}
    </section>
  );
}
