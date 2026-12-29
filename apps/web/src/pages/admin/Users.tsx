import {useState} from 'react';
import {useLocation} from 'wouter';
import {plural} from '../../lib/format';
import type {AdminUser} from '@snake/shared';
import {UserForm} from '../../components/admin/UserForm';
import {AdminList} from '../../components/admin/AdminList';
import {Avatar, Badge, Button, Cell} from '@ex-operato/design-kit';
import {yesNo, type Filter} from '../../components/admin/FilterMenu';

const FILTERS: Filter[] = [
  {
    key: 'status',
    label: 'Status',
    options: [
      {value: 'active', label: 'Active'},
      {value: 'disabled', label: 'Disabled'},
    ],
  },
  yesNo('admin', 'Role', 'Admins', 'Not admins'),
  yesNo('govee', 'Govee', 'Has Govee', 'No Govee'),
  yesNo('bridge', 'Bridge', 'Has bridge', 'No bridge'),
];

export default function UsersPage() {
  const [, nav] = useLocation();
  const [creating, setCreating] = useState(false);
  return (
    <>
      <AdminList<AdminUser>
        title="Users"
        list="users"
        noun="user"
        filters={FILTERS}
        action={
          <Button size="sm" onClick={() => setCreating(true)}>
            New User
          </Button>
        }
        row={u => (
          <Cell
            key={u.id}
            href={`/admin/users/${u.id}`}
            chevron
            lead={<Avatar name={u.displayName} />}
            title={u.displayName}
            detail={`${u.email} · ${plural(u.collections, 'collection')}, ${plural(u.snakes, 'snake')}, ${plural(u.devices, 'device')}`}
            trailing={
              <>
                {u.isAdmin && <Badge tone="info">Admin</Badge>}
                {u.disabledAt && <Badge tone="bad">Disabled</Badge>}
              </>
            }
          />
        )}
      />
      {creating && <UserForm onClose={() => setCreating(false)} onSaved={id => nav(`/admin/users/${id}`)} />}
    </>
  );
}
