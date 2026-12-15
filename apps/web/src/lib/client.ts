import {API_URL} from '../config';
import {createClient} from '@ex-operato/api-kit/client';

export {badgeText} from '@ex-operato/api-kit/client';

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
  startSignIn,
  finishSignIn,
  reconnectDiscord,
  useUnread,
  setUnread,
  refetchUnread,
  fetchInbox,
  markRead,
  markAllRead,
} = client;
