import type {Request} from 'express';
import type {SnakeTokenService} from '../auth.tokens';
import {bearerToken, TokenService} from '@ex-operato/api-kit';
import {ForbiddenException, Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext} from '@nestjs/common';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(@Inject(TokenService) private tokens: SnakeTokenService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const token = bearerToken(ctx.switchToHttp().getRequest<Request>().headers.authorization);
    const session = token ? await this.tokens.session(token).catch(() => undefined) : undefined;
    if (!session) throw new UnauthorizedException();
    if (!session.isAdmin || session.loginAsId) throw new ForbiddenException('Admins only');
    return true;
  }
}
