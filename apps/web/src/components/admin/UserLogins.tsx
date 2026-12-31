import {dateTimeSeconds} from '../../lib/format';
import type {AdminUserDetail} from '@snake/shared';
import {Cell, ListSection} from '@ex-operato/design-kit';

export function UserLogins({logins}: Pick<AdminUserDetail, 'logins'>) {
  return (
    <ListSection title="Admin Logins" foot="Each time an admin logged in as this user.">
      {logins.length ? (
        logins.map(l => (
          <Cell
            key={l.id}
            title={l.admin?.name ?? 'Deleted admin'}
            detail={`${dateTimeSeconds(l.createdAt)} · ${l.endedAt ? `ended ${dateTimeSeconds(l.endedAt)}` : `until ${dateTimeSeconds(l.expiresAt)}`}`}
          />
        ))
      ) : (
        <Cell detail="No admin has logged in as this user." />
      )}
    </ListSection>
  );
}
