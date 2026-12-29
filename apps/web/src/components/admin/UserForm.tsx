import {api} from '../../lib/client';
import type {AdminUser} from '@snake/shared';
import {FormSheet, toastDone} from '../../lib/toast';
import {Cell, formValue, ListSection} from '@ex-operato/design-kit';

export function UserForm(p: {user?: AdminUser; onClose: () => void; onSaved: (id: string) => void}) {
  const {user} = p;
  return (
    <FormSheet
      open
      title={user ? 'Edit User' : 'New User'}
      doneLabel={user ? 'Save' : 'Create'}
      onClose={p.onClose}
      onSubmit={async e => {
        const body = {displayName: formValue(e, 'name'), email: formValue(e, 'email')};
        if (user) await api(`/admin/users/${user.id}`, {method: 'PUT', body});
        const id = user?.id ?? (await api<{id: string}>('/admin/users', {body})).id;
        toastDone(user ? 'User saved' : 'User created');
        p.onSaved(id);
      }}
    >
      <ListSection foot={user ? 'They sign in with this email.' : 'We’ll email them a link to set a password. It works for 1 hour.'}>
        <Cell>
          <input name="name" placeholder="Name" aria-label="Name" defaultValue={user?.displayName} maxLength={80} autoComplete="off" required />
        </Cell>
        <Cell>
          <input
            name="email"
            type="email"
            placeholder="Email"
            aria-label="Email"
            defaultValue={user?.email}
            maxLength={254}
            autoComplete="off"
            required
          />
        </Cell>
      </ListSection>
    </FormSheet>
  );
}
