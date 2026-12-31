import {useEffect, useState, type ReactNode} from 'react';
import {Button, Icon, IconButton, Sheet, SheetHero, storage} from '@ex-operato/design-kit';
import {installPlatform, isStandalone, useInstallPrompt, type InstallPlatform} from '../../lib/client';

const DISMISSED_KEY = 'snake.install-dismissed';

const share = (
  <svg className="install-share" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 15V3m0 0L8 7m4-4 4 4M8 10H6v11h12V10h-2" />
  </svg>
);

const addToHome = [
  <>
    Tap <b>Share</b> {share}
  </>,
  <>
    Choose <b>Add to Home Screen</b>
  </>,
  <>
    Tap <b>Add</b>
  </>,
];

const STEPS: Record<InstallPlatform, ReactNode[]> = {
  'ios-safari': addToHome,
  'ios-other': [
    <>
      Open this page in <b>Safari</b>
    </>,
    ...addToHome,
  ],
  android: [
    <>Open your browser menu</>,
    <>
      Tap <b>Install app</b> or <b>Add to Home screen</b>
    </>,
  ],
  'desktop-chromium': [
    <>Click the install icon in the address bar, or open the browser menu</>,
    <>
      Choose <b>Install MySnakes</b>
    </>,
  ],
  'desktop-safari': [
    <>
      Open the <b>File</b> menu
    </>,
    <>
      Choose <b>Add to Dock</b>
    </>,
  ],
  unsupported: [
    <>
      Open this page in <b>Chrome</b>, <b>Edge</b> or <b>Safari</b>
    </>,
    <>Install MySnakes from there</>,
  ],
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

export function InstallReminder() {
  const standalone = useStandalone();
  const [showSteps, setShowSteps] = useState(false);
  const {canPrompt, installed, promptInstall} = useInstallPrompt();
  const [dismissed, setDismissed] = useState(() => storage.get(DISMISSED_KEY) !== null);

  if (standalone || installed || dismissed) return null;

  const dismiss = () => {
    storage.set(DISMISSED_KEY, '1');
    setDismissed(true);
  };

  return (
    <footer className="install-banner">
      <div className="install-banner-inner">
        <IconButton label="Dismiss" size={44} onClick={dismiss}>
          {Icon.close()}
        </IconButton>
        <img src="/apple-touch-icon.png" alt="" />
        <div className="install-banner-text">
          <b>MySnakes</b>
          <span>Your snakes, one tap away</span>
        </div>
        <Button aria-label="Install MySnakes" onClick={() => (canPrompt ? void promptInstall() : setShowSteps(true))}>
          Install
        </Button>
      </div>
      <Sheet open={showSteps} onClose={() => setShowSteps(false)} width={400} closeButton>
        <SheetHero art={<img className="install-art" src="/apple-touch-icon.png" alt="" />} title="Install MySnakes" />
        <ol className="install-steps">
          {STEPS[installPlatform()].map((step, i) => (
            <li key={i}>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </Sheet>
    </footer>
  );
}
