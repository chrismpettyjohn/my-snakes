import {Component, type ReactNode} from 'react';
import {Button, EmptyState} from '@ex-operato/design-kit';

export class CrashGuard extends Component<{children: ReactNode}, {crashed: boolean}> {
  state = {crashed: false};

  static getDerivedStateFromError() {
    return {crashed: true};
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <div role="alert">
        <EmptyState title="Something went wrong" action={<Button onClick={() => window.location.reload()}>Reload</Button>}>
          Your snakes and logs are safe. Reload to keep going.
        </EmptyState>
      </div>
    );
  }
}
