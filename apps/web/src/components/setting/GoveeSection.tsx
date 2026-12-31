import {useState} from 'react';
import {sdk} from '../../lib/client';
import {updatedText} from './device';
import {useHome} from '../../lib/home';
import {DeviceHead} from './DeviceHead';
import {DeviceMenu} from './DeviceMenu';
import {ChannelCell} from './ChannelCell';
import {FormSheet} from '../../lib/toast';
import type {Devices} from './useDevices';
import {ago, plural} from '../../lib/format';
import {SettingSection} from './SettingSection';
import {DEVICE_GLYPH, TILE} from '../../lib/icons';
import {GOVEE_CHANNEL, type SetGoveeKeyInput} from '@snake/shared';
import {Badge, Cell, confirmAction, formValue, Icon, IconTile, MenuItem, MenuSeparator, LoadCell, OptionsMenu} from '@ex-operato/design-kit';

export function GoveeSection(p: {devices: Devices}) {
  const {homeId, isOwner} = useHome();
  const {data, error, refetch, run, save} = p.devices;
  const govee = data?.govee;
  const govees = data?.devices.filter(d => d.kind === 'govee') ?? [];
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const syncGovee = async () => {
    await sdk.govee.refresh();
    const fresh = homeId ? await sdk.homes.devices(homeId) : null;
    if (!fresh?.govee?.lastError) return;
    void refetch();
    throw new Error(fresh.govee.lastError);
  };
  const disconnect = async () => {
    const message = 'Disconnect Govee? Its sensors stop updating.';
    if (await confirmAction({message, action: 'Disconnect'})) void run(sdk.govee.disconnect, 'Govee disconnected');
  };
  const accountMenu = (
    <OptionsMenu label="Govee options">
      <MenuItem onSelect={() => run(syncGovee, 'Govee synced')}>Sync Now</MenuItem>
      <MenuItem onSelect={() => setEditing(true)}>Replace API Key</MenuItem>
      <MenuSeparator />
      <MenuItem danger onSelect={disconnect}>
        Disconnect Govee
      </MenuItem>
    </OptionsMenu>
  );

  return (
    <>
      <SettingSection
        title="Govee"
        icon={DEVICE_GLYPH.govee()}
        color={TILE.govee}
        foot={
          !data || govee?.configured ? undefined : (
            <>
              Get a key in the Govee Home app under <b>Profile → Settings → Apply for API Key</b>. Assign each sensor to a snake's hot or cold side.
            </>
          )
        }
      >
        {!data ? (
          <LoadCell what="Govee" error={error} onRetry={refetch} />
        ) : govee?.configured ? (
          <>
            <DeviceHead
              expanded={expanded}
              onToggle={() => setExpanded(!expanded)}
              tile={<IconTile color={TILE.govee}>{Icon.cloud()}</IconTile>}
              title={govee.email ?? 'Govee account'}
              detail={govee.lastError ?? `${plural(govees.length, 'sensor')} · synced ${ago(govee.lastSyncAt)}`}
              badge={<Badge tone={govee.lastError ? 'bad' : 'ok'}>{govee.lastError ? 'Error' : 'Connected'}</Badge>}
              menu={isOwner ? accountMenu : undefined}
            />
            {expanded &&
              govees.map(d => (
                <ChannelCell
                  key={d.id}
                  d={d}
                  c={d.channels.find(c => c.channel === GOVEE_CHANNEL) ?? {channel: GOVEE_CHANNEL, label: null, snakeIds: [], role: null}}
                  devices={p.devices}
                  title={d.name}
                  detail={d.lastError ?? updatedText(d, d.model)}
                  menu={isOwner && <DeviceMenu device={d} devices={p.devices} />}
                />
              ))}
          </>
        ) : isOwner ? (
          <Cell action onClick={() => setEditing(true)}>
            Connect Govee Account…
          </Cell>
        ) : (
          <Cell title={<span className="dk-quiet">Not connected</span>} />
        )}
      </SettingSection>

      <FormSheet
        open={editing}
        title="Govee"
        onClose={() => setEditing(false)}
        onSubmit={async e => {
          const input: SetGoveeKeyInput = {email: formValue(e, 'email'), apiKey: formValue(e, 'apiKey')};
          await save(() => sdk.govee.connect(input), 'Govee account saved');
          setEditing(false);
        }}
        foot={
          <>
            In the Govee Home app: <b>Profile → Settings → Apply for API Key</b>. Sensors appear here after the first sync.
          </>
        }
      >
        <Cell>
          <input
            key={govee?.email ?? ''}
            name="email"
            type="email"
            required
            placeholder="Govee account email"
            defaultValue={govee?.email ?? ''}
            data-autofocus
          />
        </Cell>
        <Cell>
          <input name="apiKey" type="password" required placeholder="API key" />
        </Cell>
      </FormSheet>
    </>
  );
}
