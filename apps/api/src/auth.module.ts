import {kitOptions} from './config';
import {SnakeAuthHooks} from './auth.hooks';
import {HomeModule} from './home/home.module';
import {SnakeAuthService} from './auth.service';
import {SnakeTokenService} from './auth.tokens';
import {GoveeModule} from './govee/govee.module';
import type {DynamicModule} from '@nestjs/common';
import {ApiKitModule, AuthModule, AuthService, TokenService} from '@ex-operato/api-kit';

const kitCore = ApiKitModule.forRoot(kitOptions);
export const coreModule: DynamicModule = {
  ...kitCore,
  providers: [...(kitCore.providers ?? []), {provide: TokenService, useClass: SnakeTokenService}],
};

const kitAuth = AuthModule.forRoot({
  hooks: SnakeAuthHooks,
  imports: [HomeModule, GoveeModule],
  welcome: {title: 'Welcome to MySnakes', body: 'Alerts from MySnakes will show up here.', url: '/'},
});
export const authModule: DynamicModule = {
  ...kitAuth,
  providers: [...(kitAuth.providers ?? []), {provide: AuthService, useClass: SnakeAuthService}],
};
