import {AuthService} from './auth.service';
import {ZodPipe} from '../common/zod.pipe';
import {Public, UserId} from './auth.decorators';
import {Body, Controller, Get, Post, Query} from '@nestjs/common';
import {DiscordOAuthService} from '../discord/discord-oauth.service';
import {DiscordAuthUrlInput, DiscordLoginInput, type AuthResponse, type DiscordAuthUrl, type Me} from '@snake/shared';

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private discord: DiscordOAuthService,
  ) {}

  @Public()
  @Get('discord/url')
  discordUrl(@Query(new ZodPipe(DiscordAuthUrlInput)) query: DiscordAuthUrlInput): DiscordAuthUrl {
    return {url: this.discord.authorizeUrl(query.state)};
  }

  @Public()
  @Post('discord')
  discordLogin(@Body(new ZodPipe(DiscordLoginInput)) body: DiscordLoginInput): Promise<AuthResponse> {
    return this.auth.discordLogin(body.code);
  }

  @Get('me')
  me(@UserId() userId: string): Promise<Me> {
    return this.auth.me(userId);
  }
}
