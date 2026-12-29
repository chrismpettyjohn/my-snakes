import {eq} from 'drizzle-orm';
import type {Request} from 'express';
import type {Ok} from '@snake/shared';
import {adminLogins} from '../db/schema';
import {DB, type Db} from '../db/db.module';
import type {SnakeTokenService} from '../auth.tokens';
import {bearerToken, TokenService} from '@ex-operato/api-kit';
import {BadRequestException, Controller, HttpCode, Inject, Post, Req} from '@nestjs/common';

@Controller('login-as')
export class LoginAsController {
  constructor(
    @Inject(DB) private db: Db,
    @Inject(TokenService) private tokens: SnakeTokenService,
  ) {}

  @Post('end')
  @HttpCode(200)
  async end(@Req() req: Request): Promise<Ok> {
    const {loginAsId} = await this.tokens.session(bearerToken(req.headers.authorization) ?? '');
    if (!loginAsId) throw new BadRequestException('Not logged in as someone else.');
    await this.db.update(adminLogins).set({endedAt: new Date()}).where(eq(adminLogins.id, loginAsId));
    return {ok: true};
  }
}
