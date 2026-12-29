import type {ReactNode} from 'react';
import {Accordion, IconTile, ListSection, type GradientName} from '@ex-operato/design-kit';

export function SettingSection(p: {title: string; icon: ReactNode; color: GradientName; open?: boolean; foot?: ReactNode; children: ReactNode}) {
  return (
    <ListSection className="setting-section">
      <Accordion
        open={p.open}
        label={
          <span className="acc-lead">
            <IconTile color={p.color}>{p.icon}</IconTile>
            {p.title}
          </span>
        }
      >
        {p.children}
        {p.foot && <p className="dk-list-foot">{p.foot}</p>}
      </Accordion>
    </ListSection>
  );
}
