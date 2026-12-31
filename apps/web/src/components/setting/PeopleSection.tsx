import {useState} from 'react';
import {TILE} from '../../lib/icons';
import type {Member} from '@snake/shared';
import {SettingSection} from './SettingSection';
import {sdk, useAuth, useRealtime} from '../../lib/client';
import {FormSheet, toastDone, useAction} from '../../lib/toast';
import {currentHomeId, refetchHomes, useHome} from '../../lib/home';
import {Avatar, Cell, confirmAction, formValue, Icon, MenuItem, useResource, LoadCell, OptionsMenu} from '@ex-operato/design-kit';

export function PeopleSection() {
  const {homeId, current, isOwner} = useHome();
  const {data: members, error, refetch} = useResource(homeId, sdk.homes.members);
  useRealtime('homes', () => void refetch());
  const {run} = useAction();
  const [adding, setAdding] = useState(false);

  const me = useAuth(s => s.me);
  const removeMember = async (m: Member) => {
    const leaving = m.id === me?.id;
    const message = leaving
      ? `Leave ${current?.name}? You won't see its snakes unless you're added again.`
      : `Remove ${m.displayName} from ${current?.name}? They'll stop seeing its snakes and alerts.`;
    if (!homeId || !(await confirmAction({message, action: leaving ? 'Leave' : 'Remove'}))) return;
    return run(async () => {
      await sdk.homes.removeMember(homeId, m.id);
      toastDone(leaving ? `You left ${current?.name}` : `${m.displayName} removed`);
      if (leaving) await refetchHomes();
      else await refetch();
    });
  };

  return (
    <>
      <SettingSection
        title="People"
        icon={Icon.people()}
        color={TILE.people}
        foot="Everyone here sees these snakes and sensors. Only owners can change devices."
      >
        {!members && <LoadCell what="people" error={error} onRetry={refetch} />}
        {members?.map(m => (
          <Cell
            key={m.id}
            lead={<Avatar name={m.displayName} />}
            title={m.displayName}
            detail={m.email}
            value={<span className="member-role">{m.role}</span>}
            trailing={
              m.role === 'member' &&
              (isOwner || m.id === me?.id) && (
                <OptionsMenu label={`${m.displayName} options`}>
                  <MenuItem danger onSelect={() => void removeMember(m)}>
                    {m.id === me?.id ? 'Leave Collection' : 'Remove from Collection'}
                  </MenuItem>
                </OptionsMenu>
              )
            }
          />
        ))}
        {isOwner && (
          <Cell action onClick={() => setAdding(true)}>
            Add Person…
          </Cell>
        )}
      </SettingSection>

      <FormSheet
        open={adding}
        title="Add Person"
        onClose={() => setAdding(false)}
        onSubmit={async e => {
          const email = formValue(e, 'email');
          await sdk.homes.addMember(currentHomeId(), {email});
          toastDone(`${email} added`);
          void refetch();
          setAdding(false);
        }}
        foot="They need a MySnakes account first. Use the email they sign in with."
      >
        <Cell>
          <input name="email" type="email" required maxLength={254} placeholder="Email" autoCapitalize="off" autoComplete="off" data-autofocus />
        </Cell>
      </FormSheet>
    </>
  );
}
