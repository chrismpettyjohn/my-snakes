import {ago} from '../lib/format';
import {Icon} from '../lib/icons';
import {createAction} from '../lib/action';
import {useNavigate} from '@solidjs/router';
import {PageHead, Section} from '../lib/ui';
import {createResource, For, Show} from 'solid-js';
import type {UserNotification} from '@snake/shared';
import {fetchInbox, markAllRead, markRead, setUnread} from '../lib/notifications';

export default function Notifications() {
  const nav = useNavigate();
  const [inbox, {mutate}] = createResource(fetchInbox);
  const {busy, error, run} = createAction();
  const items = () => inbox()?.items ?? [];
  const unread = () => inbox()?.unread ?? 0;

  const showRead = (matches: (n: UserNotification) => boolean) =>
    mutate(prev => {
      if (!prev) return prev;
      const readAt = new Date().toISOString();
      const items = prev.items.map(n => (!n.readAt && matches(n) ? {...n, readAt} : n));
      const changed = items.filter((n, i) => n !== prev.items[i]).length;
      const unread = Math.max(0, prev.unread - changed);
      setUnread(unread);
      return {items, unread};
    });

  const read = (n: UserNotification) =>
    run(async () => {
      await markRead(n.id);
      showRead(x => x.id === n.id);
    });
  const readAll = () =>
    run(async () => {
      await markAllRead();
      showRead(() => true);
    });
  const open = async (n: UserNotification) => {
    if (!n.readAt) await read(n);
    if (n.url) nav(n.url);
  };

  return (
    <>
      <PageHead title="Notifications" sub={unread() ? `${unread()} unread` : 'All caught up'}>
        <Show when={unread() > 0}>
          <button type="button" class="btn gray" disabled={busy()} onClick={readAll}>
            Mark All as Read
          </button>
        </Show>
      </PageHead>
      <Show when={error()}>
        <p class="error">{error()}</p>
      </Show>
      <Section foot="Marking a notification as read removes its Discord DM. It stays here in your history.">
        <For each={items()} fallback={<div class="cell detail">No notifications yet.</div>}>
          {n => (
            <div class={`cell notification ${n.readAt ? 'read' : 'unread'}`}>
              <span class="notification-dot" />
              <button type="button" class="grow notification-body" onClick={() => void open(n)}>
                <span class="title">{n.title}</span>
                <span class="detail">{n.body}</span>
                <span class="detail">{ago(n.createdAt)}</span>
              </button>
              <Show when={!n.readAt}>
                <button type="button" class="icon-btn" aria-label="Mark as read" title="Mark as read" disabled={busy()} onClick={() => void read(n)}>
                  {Icon.check()}
                </button>
              </Show>
            </div>
          )}
        </For>
      </Section>
    </>
  );
}
