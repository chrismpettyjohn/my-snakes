import {Link} from 'wouter';
import {useState} from 'react';
import {useAction} from '../lib/toast';
import {forgotPassword} from '../lib/client';
import {AuthForm} from '../components/auth/AuthForm';
import {AuthCard, Field, formField} from '@ex-operato/design-kit';

function SentCheck() {
  return (
    <div className="sent-check" aria-hidden="true">
      <svg viewBox="0 0 52 52">
        <circle className="sent-check-circle" cx="26" cy="26" r="24" />
        <path className="sent-check-mark" d="M15 27l7 7 15-15" />
      </svg>
    </div>
  );
}

export default function ForgotPassword() {
  const {busy, run} = useAction();
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = (data: FormData) =>
    run(async () => {
      const email = formField(data, 'email');
      await forgotPassword(email);
      setSentTo(email);
    });

  if (sentTo)
    return (
      <AuthCard
        logo={<SentCheck />}
        title="Check Your Email"
        lede={`If ${sentTo} has a MySnakes account, we've sent it a link to set a password. The link works for an hour.`}
      >
        <div className="dk-auth-links">
          <Link href="/login">Back to sign in</Link>
        </div>
      </AuthCard>
    );

  return (
    <AuthForm
      title="Forgot Password"
      lede="Enter your email and we'll send you a link to set a new password."
      busy={busy}
      submit="Email Me a Link"
      onSubmit={submit}
      links={<Link href="/login">Back to sign in</Link>}
    >
      <Field label="Email" name="email" type="email" autoComplete="username" placeholder="Email Address" required autoFocus />
    </AuthForm>
  );
}
