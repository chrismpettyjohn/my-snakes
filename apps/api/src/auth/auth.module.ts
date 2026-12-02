import {Module} from '@nestjs/common';
import {APP_GUARD} from '@nestjs/core';
import {AuthGuard} from './auth.guard';
import {AuthService} from './auth.service';
import {TokenService} from './token.service';
import {HomeModule} from '../home/home.module';
import {AuthController} from './auth.controller';
import {DiscordModule} from '../discord/discord.module';
import {NotificationModule} from '../notification/notification.module';

@Module({
  imports: [HomeModule, DiscordModule, NotificationModule],
  controllers: [AuthController],
  providers: [AuthService, TokenService, {provide: APP_GUARD, useClass: AuthGuard}],
})
export class AuthModule {}
