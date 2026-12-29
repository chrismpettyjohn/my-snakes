import {useLocation} from 'wouter';
import {ago} from '../../lib/format';
import {DeviceTile} from '../../lib/icons';
import {AdminList} from '../../components/admin/AdminList';
import {Badge, Cell, MenuItem} from '@ex-operato/design-kit';
import type {Filter} from '../../components/admin/FilterMenu';
import type {AdminDevice, AdminDeviceState} from '@snake/shared';
import {OptionsMenu} from '../../components/setting/OptionsMenu';

const STATE = {
  reporting: {label: 'Reporting', tone: 'ok'},
  stale: {label: 'Stale', tone: 'warn'},
  error: {label: 'Error', tone: 'bad'},
  paused: {label: 'Paused', tone: 'neutral'},
} as const satisfies Record<AdminDeviceState, {label: string; tone: string}>;

const FILTERS: Filter[] = [
  {
    key: 'kind',
    label: 'Kind',
    options: [
      {value: 'herpstat', label: 'Herpstat'},
      {value: 'govee', label: 'Govee'},
    ],
  },
  {key: 'state', label: 'State', options: Object.entries(STATE).map(([value, {label}]) => ({value, label}))},
];

export default function DevicesPage() {
  const [, nav] = useLocation();
  return (
    <AdminList<AdminDevice>
      title="Devices"
      list="devices"
      noun="device"
      scopes={['user', 'collection', 'snake']}
      filters={FILTERS}
      row={d => (
        <Cell
          key={d.id}
          lead={<DeviceTile kind={d.kind} />}
          title={d.name}
          detail={[
            d.model,
            d.owner.name,
            d.snakes.map(s => s.name).join(', ') || 'No snakes linked',
            d.lastSeenAt ? `seen ${ago(d.lastSeenAt)}` : 'never seen',
            d.state === 'error' && d.lastError,
          ]
            .filter(Boolean)
            .join(' · ')}
          trailing={
            <>
              <Badge tone={STATE[d.state].tone}>{STATE[d.state].label}</Badge>
              <OptionsMenu label={`${d.name} options`}>
                <MenuItem onSelect={() => nav(`/admin/users/${d.owner.id}`)}>View Owner</MenuItem>
                <MenuItem onSelect={() => nav(`/admin/devices?user=${d.owner.id}`)}>All from {d.owner.name}</MenuItem>
              </OptionsMenu>
            </>
          }
        />
      )}
    />
  );
}
