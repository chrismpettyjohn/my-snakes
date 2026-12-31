import {env} from './config';
import * as schema from './db/schema';
import {migrator} from './db/migrate';
import {APP_FILTER} from '@nestjs/core';
import {JobModule} from './job/job.module';
import {HomeModule} from './home/home.module';
import {setupTimescale} from './db/timescale';
import {AGENT_ENTRY} from '@snake/lan-bridge';
import {AppController} from './app.controller';
import {AdminModule} from './admin/admin.module';
import {GoveeModule} from './govee/govee.module';
import {RefuseLoginAs} from './login-as.middleware';
import {CommonModule} from './common/common.module';
import {DeviceModule} from './device/device.module';
import {BridgeModule} from './bridge/bridge.module';
import {authModule, coreModule} from './auth.module';
import {ReadingModule} from './reading/reading.module';
import {WebhookModule} from './webhook/webhook.module';
import {HusbandryModule} from './husbandry/husbandry.module';
import {Module, RequestMethod, type MiddlewareConsumer, type NestModule} from '@nestjs/common';
import {
  BridgeModule as KitBridgeModule,
  bundledAgent,
  DatabaseErrorFilter,
  DatabaseModule,
  NotificationModule,
  RealtimeModule,
} from '@ex-operato/api-kit';

@Module({
  imports: [
    coreModule,
    DatabaseModule.forRoot({url: env.databaseUrl, schema, migrator, afterMigrate: setupTimescale}),
    NotificationModule.forRoot(),
    RealtimeModule.forRoot(),
    authModule,
    KitBridgeModule.forRoot({
      mode: 'multiple',
      agent: bundledAgent(AGENT_ENTRY),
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
  }
}
