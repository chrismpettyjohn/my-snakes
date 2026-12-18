import {AuthCardLogo} from './AuthForm';
import {AuthCard, Button} from '@ex-operato/design-kit';
import {useEffect, useState, type ReactNode} from 'react';
import {installPlatform, isStandalone, useInstallPrompt, type InstallPlatform} from '../../lib/client';

const STEPS: Record<InstallPlatform, ReactNode> = {
  'ios-safari': (
    <>
      Tap <b>Share</b>, then <b>Add to Home Screen</b>. Open MySnakes from your Home Screen to continue.
    </>
  ),
  'ios-other': (
    <>
      Open this page in <b>Safari</b>, tap <b>Share</b>, then <b>Add to Home Screen</b>.
    </>
  ),
  android: (
    <>
      Open your browser menu and tap <b>Install app</b> or <b>Add to Home screen</b>, then open MySnakes from there.
    </>
  ),
  'desktop-chromium': (
    <>
      Click the install icon in the address bar, or open the browser menu and choose <b>Install MySnakes</b>.
    </>
  ),
  'desktop-safari': (
    <>
      Choose <b>File → Add to Dock</b>, then open MySnakes from your Dock.
    </>
  ),
  unsupported: (
    <>
      Open this page in <b>Chrome</b>, <b>Edge</b> or <b>Safari</b> to install MySnakes.
    </>
  ),
};

function useStandalone() {
  const [standalone, setStandalone] = useState(isStandalone);
  useEffect(() => {
    const media = window.matchMedia('(display-mode: standalone)');
    const update = () => setStandalone(isStandalone());
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return standalone;
}

export function InstallGate(p: {children: ReactNode}) {
  const standalone = useStandalone();
  const {canPrompt, installed, promptInstall} = useInstallPrompt();

  if (standalone || import.meta.env.DEV) return <>{p.children}</>;

  return (
    <AuthCard
      logo={<AuthCardLogo />}
      title="Install MySnakes"
      lede={installed ? 'MySnakes is installed. Open it from your Home Screen or apps to continue.' : 'MySnakes runs as an app on your device.'}
    >
      {!installed &&
        (canPrompt ? (
          <Button block onClick={() => void promptInstall()}>
            Install MySnakes
          </Button>
        ) : (
          <p className="auth-note">{STEPS[installPlatform()]}</p>
        ))}
    </AuthCard>
  );
}
