import {useState} from 'react';
import {useAction} from '../../lib/toast';
import {PASSWORD_MIN} from '@snake/shared';
import {SettingSection} from './SettingSection';
import {PERSON_GLYPH, TILE} from '../../lib/icons';
import {changePassword, forgotPassword, useAuth} from '../../lib/client';
import {Avatar, Cell, formField, ListSection, Sheet} from '@ex-operato/design-kit';

function ChangePasswordSheet(p: {open: boolean; onClose: () => void}) {
  const {busy, run} = useAction();
  const [done, setDone] = useState(false);
  const close = () => {
    p.onClose();
    setDone(false);
  };

  const submit = (form: HTMLFormElement) =>
    run(async () => {
      const data = new FormData(form);
      const password = formField(data, 'password');
      if (password !== formField(data, 'confirm')) throw new Error('The new passwords don’t match.');
      await changePassword({current: formField(data, 'current'), password});
      form.reset();
      setDone(true);
    });

  return (
    <Sheet
      open={p.open}
      title="Change Password"
      onClose={close}
      onCancel={close}
      cancelLabel={done ? 'Done' : 'Cancel'}
      locked={busy}
      done={
        done ? null : (
          <button type="submit" form="change-password" disabled={busy}>
            Save
          </button>
        )
      }
    >
      {done ? (
        <ListSection foot="You’re signed out everywhere else. Sign in again there with the new password.">
          <Cell title="Password changed" />
        </ListSection>
      ) : (
        <form
          id="change-password"
          onSubmit={e => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <ListSection foot={`At least ${PASSWORD_MIN} characters. Other devices will be signed out.`}>
            <Cell>
              <input name="current" type="password" placeholder="Current password" autoComplete="current-password" required />
            </Cell>
            <Cell>
              <input name="password" type="password" placeholder="New password" autoComplete="new-password" minLength={PASSWORD_MIN} required />
            </Cell>
            <Cell>
              <input
                name="confirm"
                type="password"
                placeholder="Confirm new password"
                autoComplete="new-password"
                minLength={PASSWORD_MIN}
                required
              />
            </Cell>
          </ListSection>
        </form>
      )}
    </Sheet>
  );
}

function SetPasswordCell(p: {email: string}) {
  const {busy, run} = useAction();
  const [sent, setSent] = useState(false);
  const send = () =>
    run(async () => {
      await forgotPassword(p.email);
      setSent(true);
    });
  if (sent) return <Cell title="Check your email" detail={`We sent a link to ${p.email} to set your password.`} />;
  return (
    <Cell action disabled={busy} onClick={send}>
      Set a Password
    </Cell>
  );
}

export function AccountSection() {
  const current = useAuth(s => s.me);
  const [lastMe, setLastMe] = useState(current);
  if (current && current !== lastMe) setLastMe(current);
  const me = current ?? lastMe;
  const [open, setOpen] = useState(false);
  if (!me) return null;
  return (
    <>
      <SettingSection title="Account" icon={PERSON_GLYPH()} color={TILE.account} open>
        <Cell lead={<Avatar name={me.displayName} />} title={me.displayName} detail={me.email} />
        {me.hasPassword ? (
          <Cell action onClick={() => setOpen(true)}>
            Change Password
          </Cell>
        ) : (
          <SetPasswordCell email={me.email} />
        )}
      </SettingSection>
      <ChangePasswordSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
