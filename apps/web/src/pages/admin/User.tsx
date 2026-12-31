import {useState} from 'react';
import {useAction} from '../../lib/toast';
import {startActing} from '../../lib/acting';
import {sdk, useAuth} from '../../lib/client';
import {dateTimeSeconds, plural} from '../../lib/format';
import {UserForm} from '../../components/admin/UserForm';
import {UserLogins} from '../../components/admin/UserLogins';
import {UserActions} from '../../components/admin/UserActions';
import {UserConnections} from '../../components/admin/UserConnections';
import {Avatar, Badge, Button, Cell, ListSection, PageHead, useResource, LoadCell} from '@ex-operato/design-kit';

export default function UserPage({id}: {id: string}) {
  const myId = useAuth(s => s.me?.id);
  const action = useAction();
  const {busy, run} = action;
  const [editing, setEditing] = useState(false);
  const {data: u, error, refetch} = useResource(() => sdk.admin.user(id));
  if (!u)
    return (
      <ListSection>
        <LoadCell what="this user" error={error} onRetry={refetch} />
      </ListSection>
    );

  const self = u.id === myId;
  const loginAs = () => run(async () => startActing(await sdk.admin.loginAs(id)));

  return (
    <>
      <PageHead title={u.displayName} sub={u.email}>
        {!self && (
          <Button size="sm" disabled={busy || !!u.disabledAt} onClick={loginAs}>
            Log In As
          </Button>
        )}
      </PageHead>
      <ListSection title="Account">
        <Cell
          lead={<Avatar name={u.displayName} />}
          title={u.displayName}
          detail={`Joined ${dateTimeSeconds(u.createdAt)}`}
          trailing={
            <>
              {u.isAdmin && <Badge tone="info">Admin</Badge>}
              {u.disabledAt && <Badge tone="bad">Disabled</Badge>}
            </>
          }
        />
        <Cell label="Password" value={u.hasPassword ? 'Set' : 'Not set'} />
        <Cell label="Notifications" value={u.pushDevices ? plural(u.pushDevices, 'device') : 'Off'} />
        <Cell action onClick={() => setEditing(true)}>
          Edit Name and Email
        </Cell>
      </ListSection>

      <ListSection title="Data">
        <Cell href={`/admin/collections?user=${id}`} chevron label="Collections" value={u.collections} />
        <Cell href={`/admin/snakes?user=${id}`} chevron label="Snakes" value={u.snakes} />
        <Cell href={`/admin/devices?user=${id}`} chevron label="Devices" value={u.devices} />
      </ListSection>

      <UserConnections govee={u.govee} bridges={u.bridges} />
      <UserLogins logins={u.logins} />
      <UserActions user={u} self={self} action={action} onChange={refetch} />

      {editing && (
        <UserForm
          user={u}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            void refetch();
          }}
        />
      )}
    </>
  );
}
