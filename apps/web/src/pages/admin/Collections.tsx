import {useLocation} from 'wouter';
import {plural} from '../../lib/format';
import type {AdminCollection} from '@snake/shared';
import {COLLECTION_GLYPH, Icon} from '../../lib/icons';
import {yesNo} from '../../components/admin/FilterMenu';
import {AdminList} from '../../components/admin/AdminList';
import {OptionsMenu} from '../../components/setting/OptionsMenu';
import {Cell, IconTile, MenuItem, MenuLabel} from '@ex-operato/design-kit';

const FILTERS = [yesNo('shared', 'Sharing', 'Shared', 'Not shared')];

export default function CollectionsPage() {
  const [, nav] = useLocation();
  return (
    <AdminList<AdminCollection>
      title="Collections"
      list="collections"
      noun="collection"
      scopes={['user']}
      filters={FILTERS}
      row={c => (
        <Cell
          key={c.id}
          href={`/admin/snakes?collection=${c.id}`}
          lead={<IconTile color={c.color}>{(COLLECTION_GLYPH[c.icon] ?? Icon.house)()}</IconTile>}
          title={c.name}
          detail={`${plural(c.snakes, 'snake')} · ${c.members.map(m => m.name).join(', ') || 'No members'}`}
          trailing={
            <OptionsMenu label={`${c.name} options`}>
              <MenuItem onSelect={() => nav(`/admin/snakes?collection=${c.id}`)}>View Snakes</MenuItem>
              <MenuItem onSelect={() => nav(`/admin/devices?collection=${c.id}`)}>View Devices</MenuItem>
              {c.members.length > 0 && <MenuLabel>Members</MenuLabel>}
              {c.members.map(m => (
                <MenuItem key={m.id} onSelect={() => nav(`/admin/users/${m.id}`)}>
                  {m.name}
                  {m.role === 'owner' && ' (owner)'}
                </MenuItem>
              ))}
            </OptionsMenu>
          }
        />
      )}
    />
  );
}
