import {ago} from '../lib/format';
import {useLocation} from 'wouter';
import {useRealtime} from '../lib/realtime';
import type {UserNotification} from '@snake/shared';
import {fetchInbox, markAllRead, markRead, setUnread} from '../lib/notifications';
import {Button, Cell, Icon, IconButton, ListSection, PageHead, useAction, useResource} from '@ex-operato/design-kit';

export default function Notifications() {
  const [, nav] = useLocation();
  const {data: inbox, mutate, refetch} = useResource(fetchInbox);
  useRealtime('notifications', () => void refetch());
  const {busy, error, run} = useAction();
  const items = inbox?.items ?? [];
  const unread = inbox?.unread ?? 0;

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
      <PageHead title="Notifications" sub={unread ? `${unread} unread` : 'All caught up'}>
        {unread > 0 && (
          <Button variant="gray" disabled={busy} onClick={readAll}>
            Mark All as Read
          </Button>
        )}
      </PageHead>
      {error && <p className="dk-error">{error}</p>}
      <ListSection foot="Marking a notification as read removes its Discord DM. It stays here in your history.">
        {items.length ? (
          items.map(n => (
            <Cell
              key={n.id}
              className={`notification ${n.readAt ? 'read' : 'unread'}`}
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
