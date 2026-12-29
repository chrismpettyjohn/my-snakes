import {ago} from '../../lib/format';
import type {AdminUserDetail} from '@snake/shared';
import {Cell, ListSection, StatusDot} from '@ex-operato/design-kit';

function goveeText({configured, lastError, lastSyncAt}: AdminUserDetail['govee']) {
  if (!configured) return 'Not connected';
  return lastError ?? (lastSyncAt ? `Synced ${ago(lastSyncAt)}` : 'Waiting for first sync');
}

export function UserConnections({govee, bridges}: Pick<AdminUserDetail, 'govee' | 'bridges'>) {
  return (
    <ListSection title="Connections">
      <Cell
        title="Govee"
        detail={goveeText(govee)}
        trailing={govee.configured && <StatusDot tone={govee.lastError ? 'bad' : 'ok'} label={govee.lastError ? 'Error' : 'Connected'} />}
      />
      {bridges.map(b => (
        <Cell
          key={b.id}
          title={b.hostname ?? 'New bridge'}
          detail={b.lastSeenAt ? `Bridge · seen ${ago(b.lastSeenAt)}` : 'Bridge · waiting for first check-in'}
          trailing={<StatusDot tone={b.online ? 'ok' : 'bad'} label={b.online ? 'Online' : 'Offline'} />}
        />
      ))}
      {!bridges.length && <Cell title="Bridge" detail="None installed" />}
    </ListSection>
  );
}
