import {appVersion} from '../../../scripts/app-version';
import {kitOptionsFromEnv, readKitEnv} from '@ex-operato/api-kit';

export const env = readKitEnv({port: 3000, webUrl: 'http://localhost:5173'});
export const kitOptions = kitOptionsFromEnv(env, 'MySnakes', {embedColor: 0x28b446});
export const API_URL = env.apiUrl;
export const APP_VERSION = appVersion(new URL('../../..', import.meta.url).pathname, process.env.APP_VERSION);
