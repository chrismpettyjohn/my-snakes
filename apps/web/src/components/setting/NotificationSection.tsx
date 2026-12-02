import {api} from '../../lib/api';
import {Section} from '../../lib/ui';
import {startSignIn} from '../../lib/signin';
import {createResource, Show} from 'solid-js';
import {createAction} from '../../lib/action';
import {refetchUnread} from '../../lib/notifications';
import {Glyph, IconTile, TILE} from '../../lib/icons';
import type {DiscordNotificationSettings} from '@snake/shared';

const PATH = '/notifications/discord';

async function sendTest() {
  await api('/notifications/test', {method: 'POST'});
  await refetchUnread();
}

const foot = (s: DiscordNotificationSettings | undefined) => {
  if (!s) return undefined;
  if (!s.available) return 'Discord DMs aren’t set up on this server yet.';
  if (s.enabled && s.blocked)
    return <span class="error">Discord wouldn’t deliver the DM. Check that you allow DMs from apps in Discord’s privacy settings.</span>;
  if (s.enabled && !s.needsSignIn) return 'The MySnakes bot sends you alerts as Discord DMs.';
  return 'Get alerts as Discord DMs from the MySnakes app.';
};

export function NotificationSection(p: {onError: (msg: string) => void}) {
  const [settings, {mutate}] = createResource(() => api<DiscordNotificationSettings>(PATH));
  const {busy, run} = createAction(p.onError);
  const update = (method: 'POST' | 'DELETE') => run(async () => mutate(await api<DiscordNotificationSettings>(PATH, {method})));
  const on = () => settings()?.enabled && !settings()?.needsSignIn;

  return (
    <Section
      collapse="setup-notifications"
      title={
        <span class="st">
          <IconTile color={TILE.notifications}>{Glyph.bell()}</IconTile>
          Notifications
        </span>
      }
      foot={foot(settings())}
    >
      <Show when={settings()?.available}>
        <Show
          when={on()}
          fallback={
            <button type="button" class="cell action" disabled={busy()} onClick={() => (settings()?.needsSignIn ? run(startSignIn) : update('POST'))}>
              Turn On Discord DMs
            </button>
          }
        >
          <button type="button" class="cell action" disabled={busy()} onClick={() => run(sendTest)}>
            Send Test Notification
          </button>
          <button type="button" class="cell action danger" disabled={busy()} onClick={() => update('DELETE')}>
            Turn Off Discord DMs
          </button>
        </Show>
      </Show>
    </Section>
  );
}
