import type {AppNotification, UserNotification} from '@snake/shared';

export interface NotificationProvider {
  readonly name: string;
  send(userId: string, notification: UserNotification): Promise<string | undefined>;
  retract(ref: string): Promise<void>;
}

export const NOTIFICATION_PROVIDERS = Symbol('NOTIFICATION_PROVIDERS');

export const WELCOME: AppNotification = {title: 'Welcome to MySnakes', body: 'Alerts from MySnakes will show up here.', url: '/'};
