import {Public} from '@ex-operato/api-kit';
import type {AppSettings} from '@snake/shared';
import {Controller, Get} from '@nestjs/common';
import {NOTIFICATIONS_DISABLED} from './config';

@Controller()
export class AppController {
  @Get('app/settings')
  @Public()
  settings(): AppSettings {
    return {notificationsDisabled: NOTIFICATIONS_DISABLED};
  }
}
