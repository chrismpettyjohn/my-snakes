import type {ComponentProps} from 'react';
import {AuthForm as KitAuthForm} from '@ex-operato/design-kit';

export function AuthCardLogo() {
  return <img src="/logo.png" alt="MySnakes" />;
}

export const AuthForm = (p: Omit<ComponentProps<typeof KitAuthForm>, 'logo'>) => <KitAuthForm {...p} logo={<AuthCardLogo />} />;
