import {appVersion} from '../../../scripts/app-version';
import {kitOptionsFromEnv, randomToken, readKitEnv} from '@ex-operato/api-kit';

export const env = readKitEnv({port: 3000, webUrl: 'http://localhost:5173'}, {...process.env, POSTGRES_ENCRYPTION_KEY: randomToken()});
export const kitOptions = kitOptionsFromEnv(env, 'MySnakes');
export const API_URL = env.apiUrl;
export const APP_VERSION = appVersion(new URL('../../..', import.meta.url).pathname, process.env.APP_VERSION);
export const NOTIFICATIONS_DISABLED = process.env.DISABLE_NOTIFICATIONS === 'true';
export const SIGNUP_DISABLED = process.env.DISABLE_SIGNUP !== 'false';
