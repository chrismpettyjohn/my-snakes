import {useAction} from '../lib/toast';
import {refetchHomes} from '../lib/home';
import {PASSWORD_MIN} from '@snake/shared';
import {register, useAuth} from '../lib/client';
import {Link, Redirect, useLocation} from 'wouter';
import {AuthForm} from '../components/auth/AuthForm';
import {Field, formField} from '@ex-operato/design-kit';

export default function Register() {
  const [, nav] = useLocation();
  const signedIn = useAuth(s => !!s.token);
  const {busy, run} = useAction();
  if (signedIn && !busy) return <Redirect to="/dashboard" replace />;

  const submit = (data: FormData) =>
    run(async () => {
      await register({email: formField(data, 'email'), displayName: formField(data, 'name').trim(), password: formField(data, 'password')});
      await refetchHomes();
      nav('/dashboard', {replace: true});
    });

  return (
    <AuthForm
      title="Create an Account"
      lede="Keep track of your snakes, their enclosures and their care."
      busy={busy}
      submit="Create Account"
      onSubmit={submit}
      secondary={
        <Link href="/login" className="dk-btn secondary block">
          Sign In
        </Link>
      }
    >
      <Field label="First name" name="name" autoComplete="given-name" maxLength={80} required autoFocus />
      <Field label="Email" name="email" type="email" autoComplete="username" required />
      <Field
        label={`Password (at least ${PASSWORD_MIN} characters)`}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        required
      />
    </AuthForm>
  );
}
