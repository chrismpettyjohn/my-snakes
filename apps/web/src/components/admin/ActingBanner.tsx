import {acting} from '../../lib/acting';
import {useAction} from '../../lib/toast';
import {Button} from '@ex-operato/design-kit';
import {returnToAdmin, useAuth} from '../../lib/client';

export function ActingBanner() {
  const me = useAuth(s => s.me);
  const {busy, run} = useAction();
  if (!acting) return null;
  return (
    <div className="acting-banner" role="status">
      <span>
        Logged in as <b>{me ? me.displayName : '…'}</b>
      </span>
      <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(returnToAdmin)}>
        Return to Admin
      </Button>
    </div>
  );
}
