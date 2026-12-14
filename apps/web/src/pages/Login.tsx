import {useSearchParams} from 'wouter';
import {startSignIn} from '../lib/signin';
import {AuthCard, Button, useAction} from '@ex-operato/design-kit';

export default function Login() {
  const [params] = useSearchParams();
  const {busy, error, run} = useAction();

  return (
    <AuthCard
      logo={<img src="/logo.png" alt="MySnakes" />}
      title="MySnakes"
      lede="Sign in to check on your snakes."
      error={error || params.get('error')}
    >
      <Button block className="discord" disabled={busy} onClick={() => void run(startSignIn)}>
        Continue with Discord
      </Button>
    </AuthCard>
  );
}
