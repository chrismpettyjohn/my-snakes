import {Show, type JSX} from 'solid-js';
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
  tile: JSX.Element;
  title: string;
  detail: string;
  badge?: JSX.Element;
  menuLabel: string;
  onMenu?: () => void;
}) {
  return (
    <div
      class="dk-cell lead device-head"
      role="button"
      tabindex="0"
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
            <Show when={p.onMenu}>
              {open => (
                <IconButton
                  label={p.menuLabel}
                  onClick={e => {
                    e.stopPropagation();
                    open()();
                  }}
                >
                  {Icon.more()}
                </IconButton>
              )}
            </Show>
          </>
        }
      />
    </div>
  );
}
