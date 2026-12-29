import {AuthCardLogo} from './AuthForm';
import {useAction} from '../../lib/toast';
import {refetchHomes} from '../../lib/home';
import {LoadError} from '../../lib/LoadError';
import type {AppSettings} from '@snake/shared';
import {useEffect, type ReactNode} from 'react';
import {AuthCard, Button, useResource} from '@ex-operato/design-kit';
import {api, enablePush, ensureMe, isIos, logout, syncPush, usePush, useRealtime} from '../../lib/client';

function lede(support: ReturnType<typeof usePush.getState>['support']): ReactNode {
  switch (support) {
    case 'denied':
      return isIos()
        ? 'Notifications are blocked. Turn them on in Settings → Notifications → MySnakes, then come back.'
        : 'Notifications are blocked. Allow them for MySnakes in your browser or system settings, then come back.';
  }
  return 'MySnakes needs notifications on this device so you never miss an alert about your snakes.';
}

export function NotificationGate(p: {children: ReactNode}) {
  const push = usePush();
  const {busy, run} = useAction();
  const settings = useResource(() => api<AppSettings>('/app/settings'));
  useRealtime('homes', () => !settings.data && void settings.refetch());

  useEffect(() => {
    const recheck = () => document.visibilityState === 'visible' && void syncPush();
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', recheck);
    return () => {
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('focus', recheck);
    };
  }, []);

  if (settings.data?.notificationsDisabled) return <>{p.children}</>;
  if (push.subscribed === undefined || (!settings.data && !settings.error)) return null;
  if (push.subscribed || push.support === 'unsupported' || push.available === false) return <>{p.children}</>;
  if (!settings.data)
    return (
      <LoadError
        title="Couldn't reach MySnakes"
        busy={settings.loading}
        onRetry={() => Promise.all([settings.refetch(), refetchHomes(), ensureMe()])}
      />
    );

  return (
    <AuthCard logo={<AuthCardLogo />} title="Turn On Notifications" lede={lede(push.support)}>
      {push.support === 'ok' && (
        <Button block disabled={busy} onClick={() => run(enablePush)}>
          Turn On Notifications
        </Button>
      )}
      <div className="auth-links">
        <a
          href="/login"
          onClick={e => {
            e.preventDefault();
            logout();
          }}
        >
          Sign out
        </a>
      </div>
    </AuthCard>
  );
}
