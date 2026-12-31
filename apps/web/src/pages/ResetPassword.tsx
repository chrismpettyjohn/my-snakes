import {refetchHomes} from '../lib/home';
import {PASSWORD_MIN} from '@snake/shared';
import {resetPassword} from '../lib/client';
import {toastDone, useAction} from '../lib/toast';
import {AuthCard, Field} from '@ex-operato/design-kit';
import {Link, useLocation, useSearchParams} from 'wouter';
import {AuthCardLogo, AuthForm, field} from '../components/auth/AuthForm';

export default function ResetPassword() {
  const [, nav] = useLocation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const {busy, run} = useAction();

  const submit = (data: FormData) =>
    run(async () => {
      const password = field(data, 'password');
      if (password !== field(data, 'confirm')) throw new Error('The passwords don’t match.');
      await resetPassword(token, password);
      toastDone('Password changed');
      await refetchHomes();
      nav('/dashboard', {replace: true});
    });

  if (!token)
    return (
      <AuthCard logo={<AuthCardLogo />} title="Link Not Valid" lede="This link is missing its code. Ask for a new one.">
        <div className="auth-links">
          <Link href="/forgot-password">Send a new link</Link>
        </div>
      </AuthCard>
    );

  return (
    <AuthForm
      title="Choose a Password"
      lede="You’ll sign in with your email and this password from now on."
      busy={busy}
      submit="Set Password"
      onSubmit={submit}
    >
      <Field
        label={`New password (at least ${PASSWORD_MIN} characters)`}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        required
        autoFocus
      />
      <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" minLength={PASSWORD_MIN} required />
    </AuthForm>
  );
}
