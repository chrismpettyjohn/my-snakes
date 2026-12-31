import type {ReactNode} from 'react';
import {Icon} from '@ex-operato/design-kit';

export function PageBar(p: {back: string; backLabel: string; title?: ReactNode; children?: ReactNode}) {
  return (
    <header className="page-bar">
      <a className="page-bar-back" href={p.back} aria-label={p.backLabel}>
        {Icon.chevron()}
      </a>
      {p.title ? <h1>{p.title}</h1> : <span />}
      {p.children}
    </header>
  );
}
