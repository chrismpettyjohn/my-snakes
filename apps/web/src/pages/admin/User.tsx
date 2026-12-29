import {useState} from 'react';
import {useLocation} from 'wouter';
import {dateTime} from '../../lib/admin';
import {ago, plural} from '../../lib/format';
import {LoadCell} from '../../lib/LoadError';
import {startActing} from '../../lib/acting';
import {api, useAuth} from '../../lib/client';
import {ConfirmAlert} from '../../lib/ConfirmAlert';
import {toastDone, useAction} from '../../lib/toast';
import {UserForm} from '../../components/admin/UserForm';
import type {AdminUserDetail, LoginAsResponse} from '@snake/shared';
import {Avatar, Badge, Button, Cell, ListSection, PageHead, StatusDot, useResource} from '@ex-operato/design-kit';

type Confirm = {message: string; action: string; run: () => Promise<unknown>};

function deleteMessage(u: AdminUserDetail) {
  const base = `Delete ${u.displayName}? Their collections, snakes and devices are deleted for good.`;
  if (!u.sharedOwned.length) return base;
  const shared = u.sharedOwned.map(h => `${h.name} (${plural(h.members, 'other member')})`).join(', ');
  return `${base} Other members will lose: ${shared}.`;
}

export default function UserPage({id}: {id: string}) {
  const [, nav] = useLocation();
  const myId = useAuth(s => s.me?.id);
  const {busy, run} = useAction();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState<Confirm | null>(null);
  const {data: u, error, refetch} = useResource(() => api<AdminUserDetail>(`/admin/users/${id}`));
  if (!u)
    return (
      <ListSection>
        <LoadCell what="this user" error={error} onRetry={refetch} />
      </ListSection>
    );

  const self = u.id === myId;
  const path = `/admin/users/${id}`;
  const act = (done: string, fn: () => Promise<unknown>) =>
    run(async () => {
      await fn();
      toastDone(done);
      await refetch();
    });
  const flag = (name: 'admin' | 'disabled', on: boolean) => api(`${path}/${name}`, {method: 'PUT', body: {on}});
  const loginAs = () => run(async () => startActing(await api<LoginAsResponse>(`${path}/login`, {method: 'POST'})));

  const signOut = {
    message: `Sign ${u.displayName} out on every device? They won’t get notifications until they sign in again.`,
    action: 'Sign Out Everywhere',
    run: () => act('Signed out everywhere', () => api(`${path}/sign-out`, {method: 'POST'})),
  };
  const disable = {
    message: `Disable ${u.displayName}? They’re signed out and can’t sign in. Nothing is deleted.`,
    action: 'Disable Account',
    run: () => act('Account disabled', () => flag('disabled', true)),
  };
  const promote = {
    message: `Make ${u.displayName} an admin? They’ll be able to manage every user and log in as them.`,
    action: 'Make Admin',
    run: () => act('Admin added', () => flag('admin', true)),
  };
  const remove = {
    message: deleteMessage(u),
    action: 'Delete User',
    run: () =>
      run(async () => {
        await api(path, {method: 'DELETE'});
        toastDone('User deleted');
        nav('/admin/users', {replace: true});
      }),
  };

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
          detail={`Joined ${dateTime(u.createdAt)}`}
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

      <ListSection title="Connections">
        <Cell
          title="Govee"
          detail={
            u.govee.configured
              ? (u.govee.lastError ?? (u.govee.lastSyncAt ? `Synced ${ago(u.govee.lastSyncAt)}` : 'Waiting for first sync'))
              : 'Not connected'
          }
          trailing={u.govee.configured && <StatusDot tone={u.govee.lastError ? 'bad' : 'ok'} label={u.govee.lastError ? 'Error' : 'Connected'} />}
        />
        {u.bridges.map(b => (
          <Cell
            key={b.id}
            title={b.hostname ?? 'New bridge'}
            detail={b.lastSeenAt ? `Bridge · seen ${ago(b.lastSeenAt)}` : 'Bridge · waiting for first check-in'}
            trailing={<StatusDot tone={b.online ? 'ok' : 'bad'} label={b.online ? 'Online' : 'Offline'} />}
          />
        ))}
        {!u.bridges.length && <Cell title="Bridge" detail="None installed" />}
      </ListSection>

      <ListSection title="Admin Logins" foot="Each time an admin logged in as this user.">
        {u.logins.length ? (
          u.logins.map(l => (
            <Cell
              key={l.id}
              title={l.admin?.name ?? 'Deleted admin'}
              detail={`${dateTime(l.createdAt)} · ${l.endedAt ? `ended ${dateTime(l.endedAt)}` : `until ${dateTime(l.expiresAt)}`}`}
            />
          ))
        ) : (
          <Cell detail="No admin has logged in as this user." />
        )}
      </ListSection>

      <ListSection title="Manage" foot={self ? 'You can’t disable, demote or delete your own account.' : undefined}>
        <Cell action disabled={busy} onClick={() => act('Password email requested', () => api(`${path}/password-email`, {method: 'POST'}))}>
          Send Password Email
        </Cell>
        <Cell action disabled={busy} onClick={() => setConfirming(signOut)}>
          Sign Out Everywhere
        </Cell>
        {!self && (
          <>
            <Cell action disabled={busy} onClick={() => (u.isAdmin ? void act('Admin removed', () => flag('admin', false)) : setConfirming(promote))}>
              {u.isAdmin ? 'Remove Admin' : 'Make Admin'}
            </Cell>
            {u.disabledAt ? (
              <Cell action disabled={busy} onClick={() => act('Account enabled', () => flag('disabled', false))}>
                Enable Account
              </Cell>
            ) : (
              <Cell action danger disabled={busy} onClick={() => setConfirming(disable)}>
                Disable Account
              </Cell>
            )}
            <Cell action danger disabled={busy} onClick={() => setConfirming(remove)}>
              Delete User
            </Cell>
          </>
        )}
      </ListSection>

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
      <ConfirmAlert
        open={!!confirming}
        message={confirming?.message ?? ''}
        action={confirming?.action ?? ''}
        onConfirm={() => void confirming?.run()}
        onClose={() => setConfirming(null)}
      />
    </>
  );
}
