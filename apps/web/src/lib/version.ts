import {API_URL} from '../config';
import {storage} from '@ex-operato/design-kit';

const VERSION: string = import.meta.env.VITE_APP_VERSION;
const ENABLED = import.meta.env.PROD && VERSION.length > 0;
const RELOADED_FOR_KEY = 'snake.reloadedFor';
const FRESH_RESUME_MS = 5_000;

let visibleSince = Date.now();
let pending = false;

export function checkVersion(res: Response) {
  if (!ENABLED) return;
  const server = res.headers.get('x-app-version');
  if (!server || server === VERSION || storage.get(RELOADED_FOR_KEY) === server) return;
  storage.set(RELOADED_FOR_KEY, server);
  if (document.visibilityState === 'visible' && Date.now() - visibleSince < FRESH_RESUME_MS) location.reload();
  else pending = true;
}

function ping() {
  fetch(`${API_URL}/version`, {cache: 'no-store'})
    .then(checkVersion)
    .catch(() => {});
}

export function watchVersion() {
  if (!ENABLED) return;
  document.addEventListener('visibilitychange', () => {
    if (pending) {
      location.reload();
      return;
    }
    if (document.visibilityState !== 'visible') return;
    visibleSince = Date.now();
    ping();
  });
}
