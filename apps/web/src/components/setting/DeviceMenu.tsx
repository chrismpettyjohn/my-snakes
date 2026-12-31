import type {ReactNode} from 'react';
import {sdk} from '../../lib/client';
import type {Devices} from './useDevices';
import type {Device} from '@snake/shared';
import {MenuItem, OptionsMenu, confirmAction} from '@ex-operato/design-kit';

export function DeviceMenu(p: {device: Device; devices: Devices; children?: ReactNode}) {
  const {id, name, syncPausedAt} = p.device;
  const {run} = p.devices;
  const remove = async () => {
    const message = `Delete ${name} and its history? This can't be undone.`;
    if (await confirmAction({message, action: 'Delete'})) void run(() => sdk.devices.remove(id), `${name} deleted`);
  };
  return (
    <OptionsMenu label={`${name} options`}>
      {p.children}
      {syncPausedAt && <MenuItem onSelect={() => run(() => sdk.devices.resume(id), `${name} syncing resumed`)}>Resume Syncing</MenuItem>}
      <MenuItem danger onSelect={remove}>
        Delete
      </MenuItem>
    </OptionsMenu>
  );
}
