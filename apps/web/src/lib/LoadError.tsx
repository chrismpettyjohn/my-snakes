import {Button, Cell, EmptyState} from '@ex-operato/design-kit';

export function LoadError(p: {title: string; busy: boolean; onRetry: () => Promise<unknown>; back?: boolean}) {
  return (
    <div role="alert">
      <EmptyState
        title={p.title}
        action={
          <Button disabled={p.busy} onClick={() => void p.onRetry()}>
            Try Again
          </Button>
        }
      >
        {p.back ? <a href="/dashboard">Back to snakes</a> : 'Check your connection, then try again.'}
      </EmptyState>
    </div>
  );
}

export function LoadCell(p: {what: string; error: unknown; onRetry: () => Promise<unknown>}) {
  if (!p.error) return <Cell title={<span className="muted">Loading…</span>} />;
  return (
    <Cell
      title={
        <span className="muted" role="alert">
          Couldn't load {p.what}
        </span>
      }
      trailing={
        <Button variant="plain" onClick={() => void p.onRetry()}>
          Try Again
        </Button>
      }
    />
  );
}
