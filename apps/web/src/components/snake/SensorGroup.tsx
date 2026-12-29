import {DeviceTile} from '../../lib/icons';
import type {DeviceKind} from '@snake/shared';
import {Accordion, Cell, Icon, vars} from '@ex-operato/design-kit';
import {isLinked, sharedText, type Sensor, type ZonePick} from './useSensorLink';

export function SensorGroup(p: {
  pick: ZonePick;
  kind: DeviceKind;
  name: string;
  sensors: Sensor[];
  titleOf: (sensor: Sensor) => string;
  busy: boolean;
  showAssigned: boolean;
  onToggleAssigned: () => void;
  onChoose: (sensor: Sensor) => void;
}) {
  const {pick, showAssigned} = p;
  const linked = p.sensors.find(({c}) => isLinked(pick, c));
  const free = p.sensors.filter(({c}) => isLinked(pick, c) || !sharedText(pick, c));
  const hidden = p.sensors.length - free.length;
  return (
    <Accordion
      label={
        <span className="acc-lead">
          <DeviceTile kind={p.kind} />
          {p.name}
        </span>
      }
      value={linked && p.titleOf(linked)}
    >
      {(showAssigned ? p.sensors : free).map(sensor => {
        const {d, c} = sensor;
        const checked = isLinked(pick, c);
        return (
          <Cell
            key={`${d.id}:${c.channel}`}
            className={checked ? 'on' : undefined}
            disabled={p.busy}
            onClick={() => p.onChoose(sensor)}
            style={vars({'--c': `var(--zone-${pick.role})`})}
            lead={<span className="chan-ic">{p.kind === 'herpstat' ? Icon.plug() : Icon.droplet()}</span>}
            title={p.titleOf(sensor)}
            detail={sharedText(pick, c)}
            checked={checked}
          />
        );
      })}
      {(showAssigned || hidden > 0) && (
        <Cell className="acc-more" onClick={p.onToggleAssigned} title={showAssigned ? 'Hide assigned' : `Show assigned (${hidden})`} />
      )}
    </Accordion>
  );
}
