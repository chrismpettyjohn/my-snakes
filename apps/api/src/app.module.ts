import * as schema from './db/schema';
import {migrator} from './db/migrate';
import {APP_FILTER} from '@nestjs/core';
import {JobModule} from './job/job.module';
import {HomeModule} from './home/home.module';
import {setupTimescale} from './db/timescale';
import {SIGNUP_DISABLED, env} from './config';
import {AppController} from './app.controller';
import {AdminModule} from './admin/admin.module';
import {GoveeModule} from './govee/govee.module';
import {signupDisabled} from './signup.middleware';
import {RefuseLoginAs} from './login-as.middleware';
import {CommonModule} from './common/common.module';
import {DeviceModule} from './device/device.module';
import {BridgeModule} from './bridge/bridge.module';
import {authModule, coreModule} from './auth.module';
import {ReadingModule} from './reading/reading.module';
import {WebhookModule} from './webhook/webhook.module';
import {HerpstatModule} from './herpstat/herpstat.module';
import {agentSource, agentVersion} from '@snake/lan-bridge';
import {HusbandryModule} from './husbandry/husbandry.module';
import {DatabaseErrorFilter} from './common/database-error.filter';
import {Module, RequestMethod, type MiddlewareConsumer, type NestModule} from '@nestjs/common';
import {BridgeModule as KitBridgeModule, DatabaseModule, NotificationModule, RealtimeModule} from '@ex-operato/api-kit';

@Module({
  imports: [
    coreModule,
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
    AdminModule,
  ],
  controllers: [AppController],
  providers: [{provide: APP_FILTER, useClass: DatabaseErrorFilter}],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RefuseLoginAs)
      .forRoutes({path: 'auth/password/change', method: RequestMethod.POST}, {path: 'notifications/push/subscription', method: RequestMethod.PUT});
    if (SIGNUP_DISABLED) consumer.apply(signupDisabled).forRoutes({path: 'auth/register', method: RequestMethod.POST});
  }
}
