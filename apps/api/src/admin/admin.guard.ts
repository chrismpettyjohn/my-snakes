import type {Request} from 'express';
import {TokenService} from '@ex-operato/api-kit';
import type {SnakeTokenService} from '../auth.tokens';
import {ForbiddenException, Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext} from '@nestjs/common';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(@Inject(TokenService) private tokens: SnakeTokenService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const session = await this.tokens.sessionFrom(ctx.switchToHttp().getRequest<Request>().headers.authorization);
    if (!session) throw new UnauthorizedException();
    if (!session.isAdmin || session.loginAsId) throw new ForbiddenException('Admins only');
    return true;
  }
}
