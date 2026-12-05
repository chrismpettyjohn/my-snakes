import {startSignIn} from '../lib/signin';
import {useSearchParams} from '@solidjs/router';
import {AuthCard, Button, createAction} from '@ex-operato/design-kit';

export default function Login() {
  const [params] = useSearchParams<{error?: string}>();
  const {busy, error, run} = createAction();

  return (
    <AuthCard logo={<img src="/logo.png" alt="MySnakes" />} title="MySnakes" lede="Sign in to check on your snakes." error={error() || params.error}>
      <Button block class="discord" disabled={busy()} onClick={() => void run(startSignIn)}>
        Continue with Discord
      </Button>
    </AuthCard>
  );
}
