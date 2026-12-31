import {sdk} from '../../lib/client';
import {plural} from '../../lib/format';
import {confirmAction} from '@ex-operato/design-kit';
import {toastDone, useAction} from '../../lib/toast';
import {ROLE_LABEL, type Device, type DeviceChannel, type SensorRole, type Snake, type SnakeStatus} from '@snake/shared';

export type ZonePick = {s: SnakeStatus; role: SensorRole; homeId?: string; snake?: Snake};
export type Sensor = {d: Device; c: DeviceChannel};

export const isLinked = ({s, role}: ZonePick, c: DeviceChannel) => c.snakeIds.includes(s.id) && c.role === role;

export function sharedText({s}: ZonePick, c: DeviceChannel) {
  const others = c.snakeIds.filter(id => id !== s.id).length;
  return others ? `Also used by ${plural(others, 'other snake')}` : undefined;
}

const assign = ({d, c}: Sensor, snakeIds: string[], role: SensorRole | null) =>
  sdk.devices.assignSensor({deviceId: d.id, channel: c.channel, snakeIds, role: snakeIds.length ? role : null});

async function confirmTakeover(pick: ZonePick, {c}: Sensor) {
  const shared = c.role !== pick.role && sharedText(pick, c);
  if (!shared) return true;
  const message = `${shared} as ${c.role ? ROLE_LABEL[c.role] : 'another zone'}. Using it here unlinks it there.`;
  return confirmAction({message, action: 'Use It Here'});
}

async function link({s, role}: ZonePick, sensor: Sensor) {
  const {c} = sensor;
  await assign(sensor, c.role === role ? [...new Set([...c.snakeIds, s.id])] : [s.id], role);
}

async function unlink({s}: ZonePick, sensor: Sensor) {
  const {c} = sensor;
  await assign(
    sensor,
    c.snakeIds.filter(id => id !== s.id),
    c.role,
  );
}

export function useSensorLink(p: {onFailed: () => void; onChange: () => void; onClose: () => void}) {
  const {busy, run} = useAction();

  const choose = (pick: ZonePick, sensors: Sensor[], target: Sensor | null) =>
    run(async () => {
      if (target && !(await confirmTakeover(pick, target))) return;
      const added = target && !isLinked(pick, target.c);
      try {
        if (added) await link(pick, target);
        if (!target) for (const sensor of sensors) if (isLinked(pick, sensor.c)) await unlink(pick, sensor);
      } catch (e) {
        p.onFailed();
        p.onChange();
        throw e;
      }
      if (!target) toastDone(`${ROLE_LABEL[pick.role]} sensor unlinked from ${pick.s.name}`);
      else if (added) toastDone(`${ROLE_LABEL[pick.role]} sensor linked to ${pick.s.name}`);
      p.onChange();
      p.onClose();
    });

  return {busy, choose};
}
