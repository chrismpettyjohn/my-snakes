import type {ReactNode} from 'react';
import {sdk} from '../../lib/client';
import {SnakePic} from '../../lib/art';
import type {Devices} from './useDevices';
import {CellContent, confirmAction} from '@ex-operato/design-kit';
import {ROLE_LABEL, rolesFor, type Device, type DeviceChannel, type SensorRole} from '@snake/shared';

const optionValue = (snakeId: string, role: SensorRole | null) => `${snakeId}|${role ?? ''}`;

export function ChannelCell(p: {d: Device; c: DeviceChannel; devices: Devices; title?: string; detail?: string; menu?: ReactNode}) {
  const {data, busy, run} = p.devices;
  const snakes = data?.snakes ?? [];
  const linked = snakes.find(s => p.c.snakeIds.includes(s.id));
  const sharers = p.c.snakeIds.filter(id => id !== linked?.id).map(id => snakes.find(s => s.id === id)?.name ?? 'another snake');
  const shared = sharers.length > 0 && `Shared with ${sharers.join(', ')}`;
  const multi = new Set(snakes.map(s => s.collection)).size > 1;
  const assign = (snakeId: string | null, role: SensorRole | null) =>
    run(
      () => sdk.devices.assignSensor({deviceId: p.d.id, channel: p.c.channel, snakeIds: snakeId ? [snakeId] : [], role}),
      snakeId ? `Sensor linked to ${snakes.find(s => s.id === snakeId)?.name ?? 'snake'}` : 'Sensor unlinked',
    );
  return (
    <label className="dk-cell indent channel-cell">
      <CellContent
        lead={linked ? <SnakePic s={linked} size={28} /> : <span className="chan-empty" />}
        title={p.title ?? p.c.label ?? p.c.channel}
        detail={[shared, p.detail].filter(Boolean).join(' · ') || undefined}
        chevron
        trailing={
          <select
            value={linked ? optionValue(linked.id, p.c.role) : ''}
            disabled={busy}
            onChange={async e => {
              const [snakeId, role] = e.currentTarget.value.split('|');
              const names = [linked?.name, ...sharers].filter(Boolean).join(', ');
              const message = `This sensor is linked to ${names}. Changing it here unlinks all of them.`;
              if (shared && !(await confirmAction({message, action: 'Change Sensor'}))) return;
              void assign(snakeId || null, (role || null) as SensorRole | null);
            }}
          >
            <option value="">Not linked</option>
            {linked && !p.c.role && <option value={optionValue(linked.id, null)}>{linked.name} · pick a zone</option>}
            {snakes.map(s => (
              <optgroup key={s.id} label={multi ? `${s.name} · ${s.collection}` : s.name}>
                {rolesFor(p.d.kind).map(r => (
                  <option key={r} value={optionValue(s.id, r)}>
                    {s.name} · {ROLE_LABEL[r]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        }
      />
      {p.menu}
    </label>
  );
}
