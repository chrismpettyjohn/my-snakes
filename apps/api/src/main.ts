import 'reflect-metadata';
import {AppModule} from './app.module';
import {bootstrapApi} from '@ex-operato/api-kit';
import {APP_VERSION, env} from './config';

await bootstrapApi(AppModule, {host: env.host, port: env.port, webUrl: env.webUrl, appVersion: APP_VERSION, textBodyRoutes: ['/webhook']});
