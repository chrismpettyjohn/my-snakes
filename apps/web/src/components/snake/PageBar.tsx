import type {ReactNode} from 'react';
import {canGoBack} from '../../lib/back';
import {Icon} from '@ex-operato/design-kit';

export function PageBar(p: {back: string; backLabel: string; title?: ReactNode; children?: ReactNode}) {
  return (
    <header className="page-bar">
      {canGoBack() ? (
        <button type="button" className="page-bar-back" aria-label="Back" onClick={() => history.back()}>
          {Icon.chevron()}
        </button>
      ) : (
        <a className="page-bar-back" href={p.back} aria-label={p.backLabel}>
          {Icon.chevron()}
        </a>
      )}
      {p.title ? <h1>{p.title}</h1> : <span />}
      {p.children}
    </header>
  );
}
