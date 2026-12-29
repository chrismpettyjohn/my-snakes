import {BaseExceptionFilter} from '@nestjs/core';
import {BadRequestException, Catch, NotFoundException, type ArgumentsHost} from '@nestjs/common';

const INVALID_DATA = /^22[0-9A-Z]{3}$/;
const MISSING_REFERENCE = '23503';

function translate(e: unknown) {
  const {name, code} = (e ?? {}) as {name?: string; code?: unknown};
  if (name !== 'PostgresError' || typeof code !== 'string') return e;
  if (INVALID_DATA.test(code)) return new BadRequestException('Something in that request isn’t valid. Check it and try again.');
  if (code === MISSING_REFERENCE) return new NotFoundException('That no longer exists. Someone may have just deleted it.');
  return e;
}

@Catch()
export class DatabaseErrorFilter extends BaseExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    super.catch(translate(e), host);
  }
}
