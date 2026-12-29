import {sdk} from '../../lib/client';
import {FormSheet, toastDone} from '../../lib/toast';
import type {AdminUser, AdminUserInput} from '@snake/shared';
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
        const input: AdminUserInput = {displayName: formValue(e, 'name'), email: formValue(e, 'email')};
        if (user) await sdk.admin.updateUser(user.id, input);
        const id = user?.id ?? (await sdk.admin.createUser(input)).id;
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
