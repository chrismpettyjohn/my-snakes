import {API_URL} from '../config';
import type {Me} from '@ex-operato/api-kit/contracts';
import {createClient} from '@ex-operato/api-kit/client';

export {badgeText, installPlatform, isIos, isStandalone, type InstallPlatform} from '@ex-operato/api-kit/client';

export const client = createClient({
  apiUrl: API_URL,
  storagePrefix: 'snake',
  appVersion: import.meta.env.PROD ? import.meta.env.VITE_APP_VERSION : undefined,
});

export const {
  api,
  token,
  logout,
  useAuth,
  useRealtime,
  signIn,
  register,
  forgotPassword,
  resetPassword,
  changePassword,
  usePush,
  enablePush,
  syncPush,
  useInstallPrompt,
  useUnread,
  setUnread,
  fetchInbox,
  markRead,
  markAllRead,
} = client;

export async function ensureMe() {
  const t = token();
  if (!t || useAuth.getState().me) return;
  const me = await api<Me>('/auth/me').catch(() => undefined);
  if (me && token() === t) useAuth.setState({me});
}
