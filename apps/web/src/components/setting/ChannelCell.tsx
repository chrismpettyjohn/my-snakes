import type {ReactNode} from 'react';
import {SnakePic} from '../../lib/art';
import {CellContent} from '@ex-operato/design-kit';
import {ROLE_LABEL, rolesFor, type Device, type DeviceChannel, type LinkableSnake, type SensorRole} from '@snake/shared';

const optionValue = (snakeId: string, role: SensorRole | null) => `${snakeId}|${role ?? ''}`;

export function ChannelCell(p: {
  d: Device;
  c: DeviceChannel;
  snakes: LinkableSnake[];
  busy: boolean;
  onAssign: (snakeId: string | null, role: SensorRole | null) => void;
  title?: string;
  detail?: string;
  menu?: ReactNode;
}) {
  const linked = p.snakes.find(s => s.id === p.c.snakeIds[0]);
  const multi = new Set(p.snakes.map(s => s.collection)).size > 1;
  return (
    <label className="dk-cell indent">
      <CellContent
        lead={linked ? <SnakePic s={linked} size={28} /> : <span className="chan-empty" />}
        title={p.title ?? p.c.label ?? p.c.channel}
        detail={p.detail}
        chevron
        trailing={
          <select
            value={p.c.snakeIds[0] ? optionValue(p.c.snakeIds[0], p.c.role) : ''}
            disabled={p.busy}
            onChange={e => {
              const [snakeId, role] = e.currentTarget.value.split('|');
              p.onAssign(snakeId || null, (role || null) as SensorRole | null);
            }}
          >
            <option value="">Not linked</option>
            {linked && !p.c.role && <option value={optionValue(p.c.snakeIds[0]!, null)}>{linked.name} · pick a zone</option>}
            {p.snakes.map(s => (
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
