import type {ReactNode} from 'react';
import {TILE} from '../../lib/icons';
import {Cell, Icon, IconTile, ListSection, Row, useAction} from '@ex-operato/design-kit';
import {api, disablePush, enablePush, isIos, refetchUnread, usePush} from '../../lib/client';

async function sendTest() {
  await api('/notifications/test', {method: 'POST'});
  await refetchUnread();
}

function foot(s: ReturnType<typeof usePush.getState>): ReactNode {
  if (s.available === false) return 'Notifications aren’t set up on this server yet. Alerts still appear under Notifications.';
  switch (s.support) {
    case 'needs-install':
      return 'Add MySnakes to your Home Screen to get notifications on this device.';
    case 'unsupported':
      return 'This browser can’t show notifications. Alerts still appear under Notifications.';
    case 'denied':
      return (
        <span className="dk-error">
          Notifications are blocked.{' '}
          {isIos() ? 'Turn them on in Settings → Notifications → MySnakes.' : 'Allow them for MySnakes in your browser or system settings.'}
        </span>
      );
  }
  return s.subscribed
    ? 'This device gets alerts as notifications. Turn them on on each device you use.'
    : 'Get alerts on this device as notifications, even when MySnakes is closed.';
}

export function NotificationSection(p: {onError: (msg: string) => void}) {
  const push = usePush();
  const {busy, run} = useAction(p.onError);
  const canToggle = push.support === 'ok' && push.available !== false;

  return (
    <ListSection
      collapse="setup-notifications"
      title={
        <Row gap={8}>
          <IconTile color={TILE.notifications}>{Icon.bell()}</IconTile>
          Notifications
        </Row>
      }
      foot={foot(push)}
    >
      {canToggle &&
        (push.subscribed ? (
          <Cell danger disabled={busy} onClick={() => run(disablePush)}>
            Turn Off on This Device
          </Cell>
        ) : (
          <Cell action disabled={busy} onClick={() => run(enablePush)}>
            Turn On Notifications
          </Cell>
        ))}
      <Cell action disabled={busy} onClick={() => run(sendTest)}>
        Send Test Notification
      </Cell>
    </ListSection>
  );
}
