import {useLocation} from 'wouter';
import {api} from '../../lib/client';
import {plural} from '../../lib/format';
import type {AdminSnake} from '@snake/shared';
import {yesNo} from '../../components/admin/FilterMenu';
import {AdminList} from '../../components/admin/AdminList';
import {OptionsMenu} from '../../components/setting/OptionsMenu';
import {Cell, MenuItem, useResource} from '@ex-operato/design-kit';

export default function SnakesPage() {
  const [, nav] = useLocation();
  const {data: species = []} = useResource(() => api<string[]>('/admin/species'));
  return (
    <AdminList<AdminSnake>
      title="Snakes"
      list="snakes"
      noun="snake"
      scopes={['user', 'collection']}
      filters={[
        {key: 'species', label: 'Species', options: species.map(s => ({value: s, label: s}))},
        yesNo('sensors', 'Sensors', 'Has sensors', 'No sensors'),
      ]}
      row={s => (
        <Cell
          key={s.id}
          href={`/admin/devices?snake=${s.id}`}
          title={s.name}
          detail={[s.species, s.collection.name, s.owner?.name, s.sensors ? plural(s.sensors, 'sensor') : 'No sensors'].filter(Boolean).join(' · ')}
          trailing={
            <OptionsMenu label={`${s.name} options`}>
              <MenuItem onSelect={() => nav(`/admin/devices?snake=${s.id}`)}>View Devices</MenuItem>
              <MenuItem onSelect={() => nav(`/admin/snakes?collection=${s.collection.id}`)}>All in {s.collection.name}</MenuItem>
              {s.owner && <MenuItem onSelect={() => nav(`/admin/users/${s.owner!.id}`)}>View Owner</MenuItem>}
            </OptionsMenu>
          }
        />
      )}
    />
  );
}
