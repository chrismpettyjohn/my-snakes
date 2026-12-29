import {SnakeTokenService} from './auth.tokens';
import type {NextFunction, Request, Response} from 'express';
import {bearerToken, TokenService} from '@ex-operato/api-kit';
import {ForbiddenException, Inject, Injectable, type NestMiddleware} from '@nestjs/common';

@Injectable()
export class RefuseLoginAs implements NestMiddleware {
  constructor(@Inject(TokenService) private tokens: SnakeTokenService) {}

  async use(req: Request, _res: Response, next: NextFunction) {
    const token = bearerToken(req.headers.authorization);
    const session = token ? await this.tokens.session(token).catch(() => undefined) : undefined;
    next(session?.loginAsId ? new ForbiddenException('You can’t do this while logged in as someone else.') : undefined);
  }
}
