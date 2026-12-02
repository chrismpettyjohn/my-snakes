import type {Request} from 'express';
import {type ExecutionContext, SetMetadata, UnauthorizedException, createParamDecorator} from '@nestjs/common';

export const IS_PUBLIC = 'auth:public';

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export const Public = () => SetMetadata(IS_PUBLIC, true);

export const UserId = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  const {userId} = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!userId) throw new UnauthorizedException();
  return userId;
});
