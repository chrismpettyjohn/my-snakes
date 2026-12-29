import {z} from 'zod';
import {DeviceKind} from './device';
import type {Me} from '@ex-operato/api-kit/contracts';
import type {HomeRole, CollectionColor, CollectionIcon} from './home';

export interface AppMe extends Me {
  isAdmin: boolean;
}

export const ADMIN_PAGE_SIZE = 50;

const YesNo = z.enum(['yes', 'no']);
export type YesNo = z.infer<typeof YesNo>;
const Id = z.string().uuid();
const Page = z.object({q: z.string().trim().max(200).optional(), offset: z.coerce.number().int().min(0).max(1_000_000).default(0)});

export const AdminUserQuery = Page.extend({
  status: z.enum(['active', 'disabled']).optional(),
  admin: YesNo.optional(),
  govee: YesNo.optional(),
  bridge: YesNo.optional(),
});
export type AdminUserQuery = z.infer<typeof AdminUserQuery>;

export const AdminCollectionQuery = Page.extend({user: Id.optional(), shared: YesNo.optional()});
export type AdminCollectionQuery = z.infer<typeof AdminCollectionQuery>;

export const AdminSnakeQuery = Page.extend({
  user: Id.optional(),
  collection: Id.optional(),
  species: z.string().max(120).optional(),
  sensors: YesNo.optional(),
});
export type AdminSnakeQuery = z.infer<typeof AdminSnakeQuery>;

export const AdminDeviceState = z.enum(['connected', 'disconnected', 'paused']);
export type AdminDeviceState = z.infer<typeof AdminDeviceState>;

export const AdminDeviceQuery = Page.extend({
  user: Id.optional(),
  collection: Id.optional(),
  snake: Id.optional(),
  kind: DeviceKind.optional(),
  state: AdminDeviceState.optional(),
});
export type AdminDeviceQuery = z.infer<typeof AdminDeviceQuery>;

export const AdminUserInput = z.object({
  displayName: z.string().trim().min(1, 'Enter a name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(254),
});
export type AdminUserInput = z.infer<typeof AdminUserInput>;

export const AdminFlagInput = z.object({on: z.boolean()});
export type AdminFlagInput = z.infer<typeof AdminFlagInput>;

export const AdminNameKind = z.enum(['user', 'collection', 'snake']);
export type AdminNameKind = z.infer<typeof AdminNameKind>;

export interface AdminPage<T> {
  items: T[];
  total: number;
}

export interface AdminRef {
  id: string;
  name: string;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
  disabledAt: string | null;
  createdAt: string;
  collections: number;
  snakes: number;
  devices: number;
}

export interface AdminLogin {
  id: string;
  admin: AdminRef | null;
  createdAt: string;
  expiresAt: string;
  endedAt: string | null;
}

export interface AdminUserDetail extends AdminUser {
  hasPassword: boolean;
  pushDevices: number;
  govee: {configured: boolean; lastSyncAt: string | null; lastError: string | null};
  bridges: {id: string; hostname: string | null; lastSeenAt: string | null; online: boolean}[];
  sharedOwned: {name: string; members: number}[];
  logins: AdminLogin[];
}

export interface AdminCollection extends AdminRef {
  icon: CollectionIcon;
  color: CollectionColor;
  createdAt: string;
  snakes: number;
  members: (AdminRef & {role: HomeRole})[];
}

export interface AdminSnake extends AdminRef {
  species: string | null;
  collection: AdminRef;
  owner: AdminRef | null;
  sensors: number;
  createdAt: string;
}

export interface AdminDevice extends AdminRef {
  kind: DeviceKind;
  model: string | null;
  owner: AdminRef;
  state: AdminDeviceState;
  lastError: string | null;
  lastSeenAt: string | null;
  snakes: AdminRef[];
}

export interface LoginAsResponse {
  id: string;
  token: string;
}
