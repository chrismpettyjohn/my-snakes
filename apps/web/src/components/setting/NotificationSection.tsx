import {api} from '../../lib/api';
import {TILE} from '../../lib/icons';
import {startSignIn} from '../../lib/signin';
import {createResource, Show} from 'solid-js';
import {refetchUnread} from '../../lib/notifications';
import type {DiscordNotificationSettings} from '@snake/shared';
import {Cell, createAction, Icon, IconTile, ListSection, Row} from '@ex-operato/design-kit';

const PATH = '/notifications/discord';

async function sendTest() {
  await api('/notifications/test', {method: 'POST'});
  await refetchUnread();
}

const foot = (s: DiscordNotificationSettings | undefined) => {
  if (!s) return undefined;
  if (!s.available) return 'Discord DMs aren’t set up on this server yet.';
  if (s.enabled && s.blocked)
    return <span class="dk-error">Discord wouldn’t deliver the DM. Check that you allow DMs from apps in Discord’s privacy settings.</span>;
  if (s.enabled && !s.needsSignIn) return 'The MySnakes bot sends you alerts as Discord DMs.';
  return 'Get alerts as Discord DMs from the MySnakes app.';
};

export function NotificationSection(p: {onError: (msg: string) => void}) {
  const [settings, {mutate}] = createResource(() => api<DiscordNotificationSettings>(PATH));
  const {busy, run} = createAction(p.onError);
  const update = (method: 'POST' | 'DELETE') => run(async () => mutate(await api<DiscordNotificationSettings>(PATH, {method})));
  const on = () => settings()?.enabled && !settings()?.needsSignIn;

  return (
    <ListSection
      collapse="setup-notifications"
      title={
        <Row gap={8}>
          <IconTile color={TILE.notifications}>{Icon.bell()}</IconTile>
          Notifications
        </Row>
      }
      foot={foot(settings())}
    >
      <Show when={settings()?.available}>
        <Show
          when={on()}
          fallback={
            <Cell action disabled={busy()} onClick={() => (settings()?.needsSignIn ? run(startSignIn) : update('POST'))}>
              Turn On Discord DMs
            </Cell>
          }
        >
          <Cell action disabled={busy()} onClick={() => run(sendTest)}>
            Send Test Notification
          </Cell>
          <Cell danger disabled={busy()} onClick={() => update('DELETE')}>
            Turn Off Discord DMs
          </Cell>
        </Show>
      </Show>
    </ListSection>
  );
}
