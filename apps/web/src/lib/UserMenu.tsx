import {acting} from './acting';
import type {ReactNode} from 'react';
import {logout, useAuth, badgeText, useIsAdmin, useUnread} from './client';
import {Avatar, Menu, MenuHeader, MenuItem, MenuSeparator, MenuTrigger, CountBadge} from '@ex-operato/design-kit';

export function UserMenu() {
  const u = useAuth(s => s.me);
  const unread = useUnread(s => s.count);
  const isAdmin = useIsAdmin();
  if (!u) return null;
  const avatar = <Avatar name={u.displayName} size={28} />;
  const count = (on?: ReactNode) => (
    <CountBadge label={`${unread} unread`} on={on}>
      {badgeText(unread ?? 0)}
    </CountBadge>
  );
  return (
    <Menu trigger={t => <MenuTrigger {...t} label={u.displayName} avatar={unread ? count(avatar) : avatar} />}>
      <MenuHeader title={u.displayName} detail={u.email} />
      <MenuItem href="/notifications">
        Notifications
        {!!unread && count()}
      </MenuItem>
      <MenuItem href="/settings">Settings</MenuItem>
      {isAdmin && (
        <>
          <MenuSeparator />
          <MenuItem danger href="/admin/users">
            Admin Panel
          </MenuItem>
          <MenuSeparator />
        </>
      )}
      <MenuItem danger onSelect={logout}>
        {acting ? 'Return to Admin' : 'Log Out'}
      </MenuItem>
    </Menu>
  );
}
