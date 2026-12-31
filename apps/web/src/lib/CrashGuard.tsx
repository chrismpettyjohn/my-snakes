import type {ReactNode} from 'react';
import {CrashGuard as KitCrashGuard} from '@ex-operato/design-kit';

export const CrashGuard = (p: {children: ReactNode}) => (
  <KitCrashGuard message="Your snakes and logs are safe. Reload to keep going.">{p.children}</KitCrashGuard>
);
