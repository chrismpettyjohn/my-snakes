import type {KeyboardEvent, ReactNode} from 'react';
import {CellContent, Icon, IconButton} from '@ex-operato/design-kit';

const onActivate = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    fn();
  }
};

export function DeviceHead(p: {
  expanded: boolean;
  onToggle: () => void;
  tile: ReactNode;
  title: string;
  detail: string;
  badge?: ReactNode;
  menuLabel: string;
  onMenu?: () => void;
}) {
  const onMenu = p.onMenu;
  return (
    <div
      className="dk-cell lead device-head"
      role="button"
      tabIndex={0}
      aria-expanded={p.expanded}
      onClick={p.onToggle}
      onKeyDown={onActivate(p.onToggle)}
    >
      <CellContent
        lead={p.tile}
        title={p.title}
        detail={p.detail}
        trailing={
          <>
            {p.badge}
            {onMenu && (
              <IconButton
                label={p.menuLabel}
                onClick={e => {
                  e.stopPropagation();
                  onMenu();
                }}
              >
                {Icon.more()}
              </IconButton>
            )}
          </>
        }
      />
    </div>
  );
}
