import {Module} from '@nestjs/common';
import {APP_GUARD} from '@nestjs/core';
import {AuthGuard} from './auth.guard';
import {AuthService} from './auth.service';
import {TokenService} from './token.service';
import {HomeModule} from '../home/home.module';
import {AuthController} from './auth.controller';

@Module({
  imports: [HomeModule],
  controllers: [AuthController],
  providers: [AuthService, TokenService, {provide: APP_GUARD, useClass: AuthGuard}],
})
export class AuthModule {}
