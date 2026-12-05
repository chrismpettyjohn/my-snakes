import {For, Show} from 'solid-js';
import {SnakePic} from '../../lib/art';
import {CellContent, Icon, IconButton} from '@ex-operato/design-kit';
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
  onMenu?: () => void;
}) {
  const linked = () => p.snakes.find(s => s.id === p.c.snakeIds[0]);
  const multi = () => new Set(p.snakes.map(s => s.collection)).size > 1;
  return (
    <label class="dk-cell indent">
      <CellContent
        lead={
          <Show when={linked()} fallback={<span class="chan-empty" />}>
            {s => <SnakePic s={s()} size={28} />}
          </Show>
        }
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
            <Show when={linked() && !p.c.role}>
              <option value={optionValue(p.c.snakeIds[0]!, null)}>{linked()!.name} · pick a zone</option>
            </Show>
            <For each={p.snakes}>
              {s => (
                <optgroup label={multi() ? `${s.name} · ${s.collection}` : s.name}>
                  <For each={rolesFor(p.d.kind)}>
                    {r => (
                      <option value={optionValue(s.id, r)}>
                        {s.name} · {ROLE_LABEL[r]}
                      </option>
                    )}
                  </For>
                </optgroup>
              )}
            </For>
          </select>
        }
      />
      <Show when={p.onMenu}>
        {open => (
          <IconButton
            label={`${p.d.name} options`}
            onClick={e => {
              e.preventDefault();
              e.stopPropagation();
              open()();
            }}
          >
            {Icon.more()}
          </IconButton>
        )}
      </Show>
    </label>
  );
}
