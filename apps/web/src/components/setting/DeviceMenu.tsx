import type {ReactNode} from 'react';
import {sdk} from '../../lib/client';
import {OptionsMenu} from './OptionsMenu';
import type {Devices} from './useDevices';
import type {Device} from '@snake/shared';
import {MenuItem} from '@ex-operato/design-kit';

export function DeviceMenu(p: {device: Device; devices: Devices; children?: ReactNode}) {
  const {id, name, syncPausedAt} = p.device;
  const {run} = p.devices;
  return (
    <OptionsMenu label={`${name} options`}>
      {p.children}
      {syncPausedAt && <MenuItem onSelect={() => run(() => sdk.devices.resume(id), `${name} syncing resumed`)}>Resume Syncing</MenuItem>}
      <MenuItem danger onSelect={() => confirm(`Delete ${name} and its history?`) && run(() => sdk.devices.remove(id), `${name} deleted`)}>
        Delete
      </MenuItem>
    </OptionsMenu>
  );
}
