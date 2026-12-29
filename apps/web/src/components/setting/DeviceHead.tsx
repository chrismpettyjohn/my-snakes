import type {ReactNode} from 'react';
import {CellContent} from '@ex-operato/design-kit';

export function DeviceHead(p: {
  expanded: boolean;
  onToggle: () => void;
  tile: ReactNode;
  title: string;
  detail: string;
  badge?: ReactNode;
  menu?: ReactNode;
}) {
  return (
    <div className="dk-cell lead device-head" onClick={p.onToggle}>
      <CellContent
        lead={p.tile}
        title={
          <button type="button" className="device-toggle" aria-expanded={p.expanded}>
            {p.title}
          </button>
        }
        detail={p.detail}
        trailing={
          <>
            {p.badge}
            {p.menu}
          </>
        }
      />
    </div>
  );
}
