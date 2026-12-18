import {eq} from 'drizzle-orm';
import {notifications} from './db/schema';
import {DB, type Db} from './db/db.module';
import type {AppSettings} from '@snake/shared';
import {NOTIFICATIONS_DISABLED} from './config';
import {Controller, Delete, Get, HttpCode, Inject} from '@nestjs/common';
import {NotificationService, Public, RealtimeService, UserId} from '@ex-operato/api-kit';

@Controller()
export class AppController {
  constructor(
    @Inject(DB) private db: Db,
    private notifications: NotificationService,
    private realtime: RealtimeService,
  ) {}

  @Get('app/settings')
  @Public()
  settings(): AppSettings {
    return {notificationsDisabled: NOTIFICATIONS_DISABLED};
  }

  @Delete('notifications')
  @HttpCode(204)
  async clearNotifications(@UserId() u: string): Promise<void> {
    await this.notifications.markAllRead(u);
    await this.db.delete(notifications).where(eq(notifications.userId, u));
    this.realtime.notify(u, {type: 'notifications'});
  }
}
