import {useEffect} from 'react';
import {ago} from '../lib/format';
import {useLocation} from 'wouter';
import {toastDone, useAction} from '../lib/toast';
import type {UserNotification} from '@snake/shared';
import {clearInbox, useRealtime, fetchInbox, markAllRead, markRead, setUnread} from '../lib/client';
import {Cell, Icon, IconButton, ListSection, MenuItem, PageHead, useResource, LoadCell, OptionsMenu, confirmAction, cx} from '@ex-operato/design-kit';

export default function Notifications() {
  const [, nav] = useLocation();
  const {data: inbox, error, mutate, refetch} = useResource(fetchInbox);
  useRealtime('notifications', () => void refetch());
  const {busy, run} = useAction();
  const unreadNow = inbox?.unread;
  useEffect(() => {
    if (unreadNow !== undefined) setUnread(unreadNow);
  }, [unreadNow]);
  const items = inbox?.items ?? [];
  const unread = inbox?.unread ?? 0;

  const showRead = (matches: (n: UserNotification) => boolean) =>
    mutate(prev => {
      if (!prev) return prev;
      const readAt = new Date().toISOString();
      const items = prev.items.map(n => (!n.readAt && matches(n) ? {...n, readAt} : n));
      const changed = items.filter((n, i) => n !== prev.items[i]).length;
      return {items, unread: Math.max(0, prev.unread - changed)};
    });

  const read = (n: UserNotification) =>
    run(async () => {
      await markRead(n.id);
      showRead(x => x.id === n.id);
    });
  const readAll = () =>
    run(async () => {
      await markAllRead();
      toastDone('All notifications marked as read');
      showRead(() => true);
    });
  const clearAll = async () => {
    if (!(await confirmAction({message: "Delete all notifications? This can't be undone.", action: 'Delete'}))) return;
    await run(async () => {
      await clearInbox();
      toastDone('Notifications deleted');
      mutate(() => ({items: [], unread: 0}));
    });
  };
  const open = async (n: UserNotification) => {
    if (!n.readAt) await read(n);
    if (n.url) nav(n.url);
  };

  return (
    <>
      <PageHead title="Notifications" sub={unread ? `${unread} unread` : ''}>
        {items.length > 0 && (
          <OptionsMenu label="Notification tools">
            <MenuItem disabled={busy || !unread} onSelect={() => void readAll()}>
              Mark as Read
            </MenuItem>
            <MenuItem danger disabled={busy} onSelect={() => void clearAll()}>
              Delete Notifications
            </MenuItem>
          </OptionsMenu>
        )}
      </PageHead>
      <ListSection>
        {!inbox ? (
          <LoadCell what="notifications" error={error} onRetry={refetch} />
        ) : items.length ? (
          items.map(n => (
            <Cell
              key={n.id}
              className={cx('notification', n.readAt ? 'read' : 'unread')}
              trailing={
                !n.readAt && (
                  <IconButton label="Mark as read" disabled={busy} onClick={() => void read(n)}>
                    {Icon.check()}
                  </IconButton>
                )
              }
            >
              <span className="notification-dot" />
              <button type="button" className="notification-body" onClick={() => void open(n)}>
                <span className="dk-cell-title">{n.title}</span>
                <span className="dk-cell-detail">{n.body}</span>
                <span className="dk-cell-detail">{ago(n.createdAt)}</span>
              </button>
            </Cell>
          ))
        ) : (
          <Cell detail="No notifications yet." />
        )}
      </ListSection>
    </>
  );
}
