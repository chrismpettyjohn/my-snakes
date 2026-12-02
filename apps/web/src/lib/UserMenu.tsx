import {Avatar} from './ui';
import {Icon} from './icons';
import {logout, me} from './api';
import {A} from '@solidjs/router';
import {onDismiss} from './dismiss';
import {createSignal, For, Show} from 'solid-js';
import {badgeText, unread} from './notifications';
import {homeId, homes, selectAll, selectHome, showAll} from './home';

export function UserMenu() {
  const [open, setOpen] = createSignal(false);
  let root: HTMLDivElement | undefined;
  onDismiss(
    () => root,
    () => setOpen(false),
  );

  return (
    <Show when={me()}>
      {u => (
        <div class="user-menu" ref={root}>
          <button
            type="button"
            class="user-btn"
            aria-haspopup="menu"
            aria-expanded={open()}
            aria-label={unread() ? `Account menu, ${unread()} unread notifications` : undefined}
            onClick={() => setOpen(!open())}
          >
            <span class="avatar-wrap">
              <Avatar name={u().displayName} src={u().avatarUrl} size={28} />
              <Show when={unread()}>{n => <span class="count-badge on-avatar">{badgeText(n())}</span>}</Show>
            </span>
            <span class="user-name">{u().username ?? u().displayName}</span>
          </button>
          <Show when={open()}>
            <div class="user-dropdown" role="menu">
              <div class="user-head">
                <span class="title">{u().username ?? u().displayName}</span>
                <span class="detail">{u().email}</span>
              </div>
              <Show when={(homes()?.length ?? 0) > 1}>
                <div class="menu-label">Collections</div>
                <For each={homes()}>
                  {h => (
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={!showAll() && h.id === homeId()}
                      class="menu-check"
                      onClick={() => {
                        selectHome(h.id);
                        setOpen(false);
                      }}
                    >
                      <span class="grow">{h.name}</span>
                      <Show when={!showAll() && h.id === homeId()}>{Icon.check()}</Show>
                    </button>
                  )}
                </For>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={showAll()}
                  class="menu-check"
                  onClick={() => {
                    selectAll();
                    setOpen(false);
                  }}
                >
                  <span class="grow">All collections</span>
                  <Show when={showAll()}>{Icon.check()}</Show>
                </button>
                <div class="menu-sep" />
              </Show>
              <A href="/notifications" role="menuitem" class="menu-check" onClick={() => setOpen(false)}>
                <span class="grow">Notifications</span>
                <Show when={unread()}>{n => <span class="count-badge">{badgeText(n())}</span>}</Show>
              </A>
              <A href="/settings" role="menuitem" onClick={() => setOpen(false)}>
                Settings
              </A>
              <button
                type="button"
                role="menuitem"
                class="danger"
                onClick={() => {
                  setOpen(false);
                  logout();
                }}
              >
                Log Out
              </button>
            </div>
          </Show>
        </div>
      )}
    </Show>
  );
}
