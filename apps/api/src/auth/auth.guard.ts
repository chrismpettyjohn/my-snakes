import {bearerToken} from './bearer';
import {Reflector} from '@nestjs/core';
import {TokenService} from './token.service';
import {IS_PUBLIC, type AuthenticatedRequest} from './auth.decorators';
import {type CanActivate, type ExecutionContext, Injectable, UnauthorizedException} from '@nestjs/common';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private tokens: TokenService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(req.headers.authorization);
    if (!token) throw new UnauthorizedException();
    req.userId = await this.tokens.verify(token).catch(() => {
      throw new UnauthorizedException();
    });
    return true;
  }
}
