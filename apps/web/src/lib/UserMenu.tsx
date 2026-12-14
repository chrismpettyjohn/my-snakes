import {logout, useAuth} from './api';
import {badgeText, useUnread} from './notifications';
import {selectAll, selectHome, useHome} from './home';
import {Avatar, Menu, MenuHeader, MenuItem, MenuLabel, MenuSeparator, MenuTrigger} from '@ex-operato/design-kit';

function CountBadge(p: {count: number; onAvatar?: boolean}) {
  return (
    <span className={p.onAvatar ? 'count-badge on-avatar' : 'count-badge'} role="img" aria-label={`${p.count} unread`}>
      {badgeText(p.count)}
    </span>
  );
}

export function UserMenu() {
  const u = useAuth(s => s.me);
  const unread = useUnread(s => s.count);
  const {homes, homeId, showAll} = useHome();
  if (!u) return null;
  return (
    <Menu
      trigger={t => (
        <MenuTrigger
          {...t}
          label={u.username ?? u.displayName}
          avatar={
            <span className="avatar-wrap">
              <Avatar name={u.displayName} src={u.avatarUrl} size={28} />
              {!!unread && <CountBadge count={unread} onAvatar />}
            </span>
          }
        />
      )}
    >
      <MenuHeader title={u.username ?? u.displayName} detail={u.email} />
      {homes.length > 1 && (
        <>
          <MenuLabel>Collections</MenuLabel>
          {homes.map(h => (
            <MenuItem key={h.id} checked={!showAll && h.id === homeId} onSelect={() => selectHome(h.id)}>
              {h.name}
            </MenuItem>
          ))}
          <MenuItem checked={showAll} onSelect={selectAll}>
            All collections
          </MenuItem>
          <MenuSeparator />
        </>
      )}
      <MenuItem href="/notifications" className="menu-count">
        Notifications
        {!!unread && <CountBadge count={unread} />}
      </MenuItem>
      <MenuItem href="/settings">Settings</MenuItem>
      <MenuItem danger onSelect={logout}>
        Log Out
      </MenuItem>
    </Menu>
  );
}
