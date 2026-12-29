import {useState} from 'react';
import {useLocation} from 'wouter';
import {sdk} from '../../lib/client';
import {plural} from '../../lib/format';
import type {AdminUserDetail} from '@snake/shared';
import {ConfirmAlert} from '../../lib/ConfirmAlert';
import {Cell, ListSection} from '@ex-operato/design-kit';
import {toastDone, type useAction} from '../../lib/toast';

type Confirm = {message: string; action: string; run: () => Promise<unknown>};

function deleteMessage(u: AdminUserDetail) {
  const base = `Delete ${u.displayName}? Their collections, snakes and devices are deleted for good.`;
  if (!u.sharedOwned.length) return base;
  const shared = u.sharedOwned.map(h => `${h.name} (${plural(h.members, 'other member')})`).join(', ');
  return `${base} Other members will lose: ${shared}.`;
}

export function UserActions(p: {user: AdminUserDetail; self: boolean; action: ReturnType<typeof useAction>; onChange: () => Promise<unknown>}) {
  const {user: u, self} = p;
  const {id} = u;
  const {busy, run} = p.action;
  const [, nav] = useLocation();
  const [confirming, setConfirming] = useState<Confirm | null>(null);
  const act = (done: string, fn: () => Promise<unknown>) =>
    run(async () => {
      await fn();
      toastDone(done);
      await p.onChange();
    });

  const signOut = {
    message: `Sign ${u.displayName} out on every device? They won’t get notifications until they sign in again.`,
    action: 'Sign Out Everywhere',
    run: () => act('Signed out everywhere', () => sdk.admin.signOutUser(id)),
  };
  const disable = {
    message: `Disable ${u.displayName}? They’re signed out and can’t sign in. Nothing is deleted.`,
    action: 'Disable Account',
    run: () => act('Account disabled', () => sdk.admin.setDisabled(id, {on: true})),
  };
  const promote = {
    message: `Make ${u.displayName} an admin? They’ll be able to manage every user and log in as them.`,
    action: 'Make Admin',
    run: () => act('Admin added', () => sdk.admin.setAdmin(id, {on: true})),
  };
  const remove = {
    message: deleteMessage(u),
    action: 'Delete User',
    run: () =>
      run(async () => {
        await sdk.admin.removeUser(id);
        toastDone('User deleted');
        nav('/admin/users', {replace: true});
      }),
  };

  return (
    <>
      <ListSection title="Manage" foot={self ? 'You can’t disable, demote or delete your own account.' : undefined}>
        <Cell action disabled={busy} onClick={() => act('Password email requested', () => sdk.admin.sendPasswordEmail(id))}>
          Send Password Email
        </Cell>
        <Cell action disabled={busy} onClick={() => setConfirming(signOut)}>
          Sign Out Everywhere
        </Cell>
        {!self && (
          <>
            <Cell
              action
              disabled={busy}
              onClick={() => (u.isAdmin ? void act('Admin removed', () => sdk.admin.setAdmin(id, {on: false})) : setConfirming(promote))}
            >
              {u.isAdmin ? 'Remove Admin' : 'Make Admin'}
            </Cell>
            {u.disabledAt ? (
              <Cell action disabled={busy} onClick={() => act('Account enabled', () => sdk.admin.setDisabled(id, {on: false}))}>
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
