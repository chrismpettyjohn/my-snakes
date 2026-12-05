import {logout, me} from './api';
import {For, Show} from 'solid-js';
import {badgeText, unread} from './notifications';
import {homeId, homes, selectAll, selectHome, showAll} from './home';
import {Avatar, Menu, MenuHeader, MenuItem, MenuLabel, MenuSeparator, MenuTrigger} from '@ex-operato/design-kit';

function CountBadge(p: {count: number; onAvatar?: boolean}) {
  return (
    <span class={p.onAvatar ? 'count-badge on-avatar' : 'count-badge'} role="img" aria-label={`${p.count} unread`}>
      {badgeText(p.count)}
    </span>
  );
}

export function UserMenu() {
  return (
    <Show when={me()}>
      {u => (
        <Menu
          trigger={t => (
            <MenuTrigger
              {...t}
              label={u().username ?? u().displayName}
              avatar={
                <span class="avatar-wrap">
                  <Avatar name={u().displayName} src={u().avatarUrl} size={28} />
                  <Show when={unread()}>{n => <CountBadge count={n()} onAvatar />}</Show>
                </span>
              }
            />
          )}
        >
          <MenuHeader title={u().username ?? u().displayName} detail={u().email} />
          <Show when={(homes()?.length ?? 0) > 1}>
            <MenuLabel>Collections</MenuLabel>
            <For each={homes()}>
              {h => (
                <MenuItem checked={!showAll() && h.id === homeId()} onSelect={() => selectHome(h.id)}>
                  {h.name}
                </MenuItem>
              )}
            </For>
            <MenuItem checked={showAll()} onSelect={selectAll}>
              All collections
            </MenuItem>
            <MenuSeparator />
          </Show>
          <MenuItem href="/notifications" class="menu-count">
            Notifications
            <Show when={unread()}>{n => <CountBadge count={n()} />}</Show>
          </MenuItem>
          <MenuItem href="/settings">Settings</MenuItem>
          <MenuItem danger onSelect={logout}>
            Log Out
          </MenuItem>
        </Menu>
      )}
    </Show>
  );
}
