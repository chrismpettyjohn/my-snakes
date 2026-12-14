import 'reflect-metadata';
import {AppModule} from './app.module';
import {APP_VERSION, env} from './config';
import {bootstrapApi} from '@ex-operato/api-kit';

await bootstrapApi(AppModule, {host: env.host, port: env.port, webUrl: env.webUrl, appVersion: APP_VERSION, textBodyRoutes: ['/webhook']});
