import * as schema from './db/schema';
import {migrator} from './db/migrate';
import {APP_FILTER} from '@nestjs/core';
import {JobModule} from './job/job.module';
import {SnakeAuthHooks} from './auth.hooks';
import {HomeModule} from './home/home.module';
import {setupTimescale} from './db/timescale';
import {AppController} from './app.controller';
import {SnakeAuthService} from './auth.service';
import {GoveeModule} from './govee/govee.module';
import {signupDisabled} from './signup.middleware';
import {CommonModule} from './common/common.module';
import {DeviceModule} from './device/device.module';
import {BridgeModule} from './bridge/bridge.module';
import {ReadingModule} from './reading/reading.module';
import {WebhookModule} from './webhook/webhook.module';
import {SIGNUP_DISABLED, env, kitOptions} from './config';
import {HerpstatModule} from './herpstat/herpstat.module';
import {agentSource, agentVersion} from '@snake/lan-bridge';
import {HusbandryModule} from './husbandry/husbandry.module';
import {DatabaseErrorFilter} from './common/database-error.filter';
import {Module, RequestMethod, type DynamicModule, type MiddlewareConsumer, type NestModule} from '@nestjs/common';
import {
  ApiKitModule,
  AuthModule,
  AuthService,
  BridgeModule as KitBridgeModule,
  DatabaseModule,
  NotificationModule,
  RealtimeModule,
} from '@ex-operato/api-kit';

const kitAuth = AuthModule.forRoot({
  hooks: SnakeAuthHooks,
  imports: [HomeModule, GoveeModule],
  welcome: {title: 'Welcome to MySnakes', body: 'Alerts from MySnakes will show up here.', url: '/'},
});
const authModule: DynamicModule = {...kitAuth, providers: [...(kitAuth.providers ?? []), {provide: AuthService, useClass: SnakeAuthService}]};

@Module({
  imports: [
    ApiKitModule.forRoot(kitOptions),
    DatabaseModule.forRoot({url: env.databaseUrl, schema, migrator, afterMigrate: setupTimescale}),
    NotificationModule.forRoot(),
    RealtimeModule.forRoot(),
    authModule,
    KitBridgeModule.forRoot({
      mode: 'multiple',
      agent: {contentType: 'text/javascript', source: agentSource, version: agentVersion},
      agentFile: 'agent.ts',
      install: {url: 'https://raw.githubusercontent.com/chrismpettyjohn/my-snakes/main/packages/lan-bridge/install', localPath: env.bridgePath},
    }),
    CommonModule,
    JobModule,
    ReadingModule,
    HomeModule,
    HusbandryModule,
    DeviceModule,
    GoveeModule,
    WebhookModule,
    HerpstatModule,
    BridgeModule,
  ],
  controllers: [AppController],
  providers: [{provide: APP_FILTER, useClass: DatabaseErrorFilter}],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    if (SIGNUP_DISABLED) consumer.apply(signupDisabled).forRoutes({path: 'auth/register', method: RequestMethod.POST});
  }
}
