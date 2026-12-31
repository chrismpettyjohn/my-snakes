import {Public} from '@ex-operato/api-kit';
import type {AppSettings} from '@snake/shared';
import {Controller, Get} from '@nestjs/common';
import {NOTIFICATIONS_DISABLED} from './config';

@Controller('app')
export class AppController {
  @Get('settings')
  @Public()
  settings(): AppSettings {
    return {notificationsDisabled: NOTIFICATIONS_DISABLED};
  }
}
