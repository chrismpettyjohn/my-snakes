import {useState} from 'react';
import {Climate} from './Climate';
import {sdk} from '../../lib/client';
import {useHome} from '../../lib/home';
import {SensorGroup} from './SensorGroup';
import {ZONE_GLYPH} from '../../lib/icons';
import {LoadCell} from '../../lib/LoadError';
import {ROLE_KIND, ROLE_LABEL, type DeviceList} from '@snake/shared';
import {isLinked, useSensorLink, type Sensor, type ZonePick} from './useSensorLink';
import {AccordionGroup, Cell, ListSection, Sheet, SheetHero, useResource, vars} from '@ex-operato/design-kit';

type DevicesResource = {data: DeviceList | undefined; error: unknown; refetch: () => Promise<unknown>};

function SensorPicker(p: {pick: ZonePick; devices: DevicesResource; link: ReturnType<typeof useSensorLink>; onClose: () => void}) {
  const {pick} = p;
  const [showAssigned, setShowAssigned] = useState(false);
  const kind = ROLE_KIND[pick.role];
  const herp = kind === 'herpstat';
  const devices = (p.devices.data?.devices ?? []).filter(d => d.kind === kind && d.channels.length);
  const sensors = devices.flatMap(d => d.channels.map(c => ({d, c})));
  const group = {
    pick,
    showAssigned,
    busy: p.link.busy,
    onToggleAssigned: () => setShowAssigned(!showAssigned),
    onChoose: (sensor: Sensor) => void p.link.choose(pick, sensors, sensor),
  };
  return (
    <div>
      <SheetHero
        art={
          <span className="pick-ic" style={vars({'--c': `var(--zone-${pick.role})`})}>
            {ZONE_GLYPH[pick.role]()}
          </span>
        }
        title={ROLE_LABEL[pick.role]}
        sub={
          <>
            {pick.s.name}
            {devices.length > 0 && <> · {herp ? 'Choose a Herpstat output' : 'Choose a Govee sensor'}</>}
          </>
        }
      />

      {pick.s.zones[pick.role] && (
        <Climate snakeId={pick.s.id} species={pick.s.species} snake={pick.snake} zones={pick.s.zones} roles={[pick.role]} />
      )}

      {!p.devices.data && (
        <ListSection>
          <LoadCell what="sensors" error={p.devices.error} onRetry={p.devices.refetch} />
        </ListSection>
      )}

      {devices.length > 0 && (
        <AccordionGroup>
          <ListSection>
            {herp ? (
              devices.map(d => (
                <SensorGroup
                  key={d.id}
                  {...group}
                  kind={d.kind}
                  name={d.name}
                  sensors={d.channels.map(c => ({d, c}))}
                  titleOf={({c}) => c.label ?? c.channel}
                />
              ))
            ) : (
              <SensorGroup {...group} kind="govee" name="Govee" sensors={sensors} titleOf={({d}) => d.name} />
            )}
          </ListSection>
        </AccordionGroup>
      )}

      <ListSection
        foot={
          <>
            Add or rename devices in{' '}
            <a href="/settings" onClick={p.onClose}>
              Settings
            </a>
            .
          </>
        }
      >
        {sensors.some(({c}) => isLinked(pick, c)) && (
          <Cell danger disabled={p.link.busy} onClick={() => void p.link.choose(pick, sensors, null)}>
            Unlink sensor
          </Cell>
        )}
      </ListSection>
    </div>
  );
}

export function ZonePicker(p: {pick: ZonePick | null; onClose: () => void; onChange: () => void}) {
  const {pick, onChange, onClose} = p;
  const current = useHome().homeId;
  const pickHome = pick ? (pick.homeId ?? current) : null;
  const devices = useResource(pickHome && pick ? {homeId: pickHome, snakeId: pick.s.id, role: pick.role} : null, ({homeId}) =>
    sdk.homes.devices(homeId),
  );
  const link = useSensorLink({onFailed: () => void devices.refetch(), onChange, onClose});
  return (
    <Sheet open={!!pick} onClose={onClose} title="Sensor">
      {pick && <SensorPicker pick={pick} devices={devices} link={link} onClose={onClose} />}
    </Sheet>
  );
}
