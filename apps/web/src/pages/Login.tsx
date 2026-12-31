import {useAction} from '../lib/toast';
import {refetchHomes} from '../lib/home';
import {SIGNUP_DISABLED} from '../config';
import {signIn, useAuth} from '../lib/client';
import {Link, Redirect, useLocation} from 'wouter';
import {AuthForm} from '../components/auth/AuthForm';
import {Field, formField, LabelWithLink} from '@ex-operato/design-kit';

export default function Login() {
  const [, nav] = useLocation();
  const signedIn = useAuth(s => !!s.token);
  const {busy, run} = useAction();
  if (signedIn && !busy) return <Redirect to="/dashboard" replace />;

  const submit = (data: FormData) =>
    run(async () => {
      await signIn({email: formField(data, 'email'), password: formField(data, 'password')});
      await refetchHomes();
      nav('/dashboard', {replace: true});
    });

  return (
    <AuthForm
      title="MySnakes"
      lede="Sign in to check on your snakes."
      busy={busy}
      submit="Sign In"
      onSubmit={submit}
      secondary={
        SIGNUP_DISABLED ? undefined : (
          <Link href="/register" className="dk-btn secondary block">
            Create an Account
          </Link>
        )
      }
    >
      <Field label="Email" name="email" type="email" autoComplete="username" required />
      <Field
        label={<LabelWithLink label="Password" link={<Link href="/forgot-password">Forgot password?</Link>} />}
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
    </AuthForm>
  );
}
