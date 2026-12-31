import {API_URL} from '../config';
import {createSdk, type AppMe} from '@snake/shared';
import {createClient} from '@ex-operato/api-kit/client';
import {acting, leaveActing, STORAGE_PREFIX} from './acting';

export {badgeText, installPlatform, isIos, onNotificationTap, useStandalone, type InstallPlatform} from '@ex-operato/api-kit/client';

const client = createClient({
  apiUrl: API_URL,
  storagePrefix: STORAGE_PREFIX,
  serviceWorker: acting ? false : undefined,
  appVersion: import.meta.env.PROD ? import.meta.env.VITE_APP_VERSION : undefined,
});

export const {
  start,
  token,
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
  clearInbox,
} = client;

export const sdk = createSdk(client.api);

export async function ensureMe() {
  const t = token();
  if (!t || useAuth.getState().me) return;
  const me = await sdk.auth.me().catch(() => undefined);
  if (me && token() === t) useAuth.setState({me});
}

export const useIsAdmin = () => useAuth(s => !acting && !!(s.me as AppMe | undefined)?.isAdmin);

export async function returnToAdmin() {
  const id = useAuth.getState().me?.id;
  await sdk.auth.endLoginAs().catch(() => {});
  leaveActing(id);
}

export const logout = () => (acting ? void returnToAdmin() : client.logout());

if (acting) {
  if (!token()) leaveActing();
  useAuth.subscribe(s => !s.token && leaveActing());
}
