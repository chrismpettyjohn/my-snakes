import {SnakeTokenService} from './auth.tokens';
import {TokenService} from '@ex-operato/api-kit';
import type {NextFunction, Request, Response} from 'express';
import {ForbiddenException, Inject, Injectable, type NestMiddleware} from '@nestjs/common';

@Injectable()
export class RefuseLoginAs implements NestMiddleware {
  constructor(@Inject(TokenService) private tokens: SnakeTokenService) {}

  async use(req: Request, _res: Response, next: NextFunction) {
    const session = await this.tokens.sessionFrom(req.headers.authorization);
    next(session?.loginAsId ? new ForbiddenException('You can’t do this while logged in as someone else.') : undefined);
  }
}
