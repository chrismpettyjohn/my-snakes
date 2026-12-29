import {ago} from '../../lib/format';
import {sdk} from '../../lib/client';
import {useHome} from '../../lib/home';
import {DeviceHead} from './DeviceHead';
import {DeviceMenu} from './DeviceMenu';
import {BridgeLogs} from './BridgeLogs';
import {Fragment, useState} from 'react';
import {ChannelCell} from './ChannelCell';
import {FormSheet} from '../../lib/toast';
import type {Device} from '@snake/shared';
import type {Devices} from './useDevices';
import {SyncMenuItem} from './SyncMenuItem';
import {LoadCell} from '../../lib/LoadError';
import {isOnline, updatedText} from './device';
import {SettingSection} from './SettingSection';
import {RawStatusSheet} from './RawStatusSheet';
import {DEVICE_GLYPH, DeviceTile, TILE} from '../../lib/icons';
import {Badge, Cell, formValue, MenuItem, MenuSeparator, StatusDot} from '@ex-operato/design-kit';

const hardware = (d: Device) => [d.model, d.firmware && `v${d.firmware}`].filter(Boolean).join(' - ') || null;

export function HerpstatSection(p: {devices: Devices}) {
  const {isOwner} = useHome();
  const {data, error, refetch, busy, run, save} = p.devices;
  const herpstats = data?.devices.filter(d => d.kind === 'herpstat') ?? [];
  const [activity, setActivity] = useState<Device | null>(null);
  const [rawStatus, setRawStatus] = useState<Device | null>(null);
  const [hostDevice, setHostDevice] = useState<Device | null>(null);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(new Set<string>());

  const toggle = (id: string) =>
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const edit = (d: Device) => {
    setHostDevice(d);
    setEditing(true);
  };

  const menu = (d: Device) => (
    <DeviceMenu device={d} devices={p.devices}>
      {d.externalId && (
        <>
          <MenuItem onSelect={() => setRawStatus(d)}>Status</MenuItem>
          <MenuItem onSelect={() => setActivity(d)}>Activity</MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={() => edit(d)}>Edit</MenuItem>
          {!d.syncPausedAt && <SyncMenuItem deviceId={d.id} name={d.name} onSynced={() => void refetch()} />}
        </>
      )}
    </DeviceMenu>
  );

  return (
    <>
      <SettingSection
        title="Herpstat"
        icon={DEVICE_GLYPH.herpstat()}
        color={TILE.herpstat}
        foot={<>Units show up here once a bridge finds them. Assign each output to a snake's basking bulb or RHP.</>}
      >
        {herpstats.map(d => (
          <Fragment key={d.id}>
            <DeviceHead
              expanded={expanded.has(d.id)}
              onToggle={() => toggle(d.id)}
              tile={
                <>
                  <DeviceTile kind={d.kind} />
                  <StatusDot corner tone={d.lastError ? 'bad' : isOnline(d) ? 'ok' : 'idle'} />
                </>
              }
              title={d.name}
              detail={
                d.lastError ??
                (d.syncPausedAt
                  ? `Sync paused ${ago(d.syncPausedAt)}`
                  : d.lastSeenAt
                    ? updatedText(d, hardware(d))
                    : 'Waiting for a bridge to find it')
              }
              badge={d.syncPausedAt ? <Badge tone="bad">Paused</Badge> : undefined}
              menu={isOwner ? menu(d) : undefined}
            />
            {d.syncPausedAt && isOwner && (
              <Cell action onClick={() => !busy && run(() => sdk.devices.resume(d.id), `${d.name} syncing resumed`)}>
                Resume Syncing {d.name}
              </Cell>
            )}
            {expanded.has(d.id) && d.channels.map(c => <ChannelCell key={c.channel} d={d} c={c} devices={p.devices} />)}
          </Fragment>
        ))}
        {!data && <LoadCell what="Herpstats" error={error} onRetry={refetch} />}
        {data && !herpstats.length && <Cell title={<span className="muted">No Herpstats yet. Install a bridge to find them.</span>} />}
      </SettingSection>

      {activity && (
        <BridgeLogs
          source="devices"
          id={activity.id}
          title={`${activity.name} Activity`}
          foot="Newest first. Only changes are listed."
          empty="No changes for this Herpstat yet."
          onClose={() => setActivity(null)}
        />
      )}
      {rawStatus && <RawStatusSheet device={rawStatus} onClose={() => setRawStatus(null)} />}

      <FormSheet
        open={editing}
        title={`Edit ${hostDevice?.name ?? 'Herpstat'}`}
        onClose={() => setEditing(false)}
        onSubmit={async e => {
          if (!hostDevice) return;
          const host = formValue(e, 'host');
          await save(() => sdk.devices.setHost(hostDevice.id, {host}), `${hostDevice.name} saved`);
          setEditing(false);
        }}
        foot={
          <>
            The address {hostDevice?.name ?? 'the Herpstat'} has on your network. Find it on the unit under <b>ADMIN</b> or in your router. The bridge
            switches to it right away.
          </>
        }
      >
        <Cell>
          <input
            key={hostDevice?.id ?? ''}
            name="host"
            required
            inputMode="decimal"
            autoComplete="off"
            pattern="^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$"
            title="An IPv4 address like 192.168.1.50"
            placeholder="IP Address"
            defaultValue={hostDevice?.host ?? ''}
            data-autofocus
          />
        </Cell>
      </FormSheet>
    </>
  );
}
