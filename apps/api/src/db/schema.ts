import {bridges, userColumns} from '@ex-operato/api-kit';
import {
  pgTable,
  pgMaterializedView,
  uuid,
  text,
  timestamp,
  doublePrecision,
  integer,
  date,
  boolean,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
  pgEnum,
  bigserial,
} from 'drizzle-orm/pg-core';
import {
  CollectionColor,
  CollectionIcon,
  DeviceKind,
  HomeRole,
  LogEventType,
  Gender,
  WebhookProviderName,
  type JobEvent,
  type JobStatus,
  type JobSummary,
  type JobTrigger,
  type Level,
  type Metric,
  type SensorRole,
  type SnakeAvatar,
} from '@snake/shared';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', {withTimezone: true}).notNull().defaultNow();

export const homeRole = pgEnum('home_role', HomeRole.options);
export const gender = pgEnum('gender', Gender.options);
export const deviceKind = pgEnum('device_kind', DeviceKind.options);
export const logType = pgEnum('log_type', LogEventType.options);
export const webhookProvider = pgEnum('webhook_provider', WebhookProviderName.options);

export const users = pgTable('users', {
  ...userColumns(),
  goveeApiKeyEnc: text('govee_api_key_enc'),
  goveeAccountEmail: text('govee_account_email'),
  goveeLastSyncAt: timestamp('govee_last_sync_at', {withTimezone: true}),
  goveeLastError: text('govee_last_error'),
  isAdmin: boolean('is_admin').notNull().default(false),
  disabledAt: timestamp('disabled_at', {withTimezone: true}),
});

export const homes = pgTable('homes', {
  id: id(),
  name: text('name').notNull(),
  icon: text('icon').$type<CollectionIcon>().notNull().default('house'),
  color: text('color').$type<CollectionColor>().notNull().default('indigo'),
  createdAt: createdAt(),
});

export const homeMembers = pgTable(
  'home_members',
  {
    homeId: uuid('home_id')
      .notNull()
      .references(() => homes.id, {onDelete: 'cascade'}),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {onDelete: 'cascade'}),
    role: homeRole('role').notNull().default('member'),
    createdAt: createdAt(),
  },
  t => [primaryKey({columns: [t.homeId, t.userId]})],
);

export const snakes = pgTable(
  'snakes',
  {
    id: id(),
    homeId: uuid('home_id')
      .notNull()
      .references(() => homes.id, {onDelete: 'cascade'}),
    name: text('name').notNull(),
    species: text('species'),
    morph: text('morph'),
    gender: gender('gender'),
    hatchDate: date('hatch_date'),
    notes: text('notes'),
    photo: text('photo'),
    avatar: text('avatar').$type<SnakeAvatar>(),
    minTempF: doublePrecision('min_temp_f'),
    maxTempF: doublePrecision('max_temp_f'),
    minHumidity: doublePrecision('min_humidity'),
    maxHumidity: doublePrecision('max_humidity'),
    baskDay: doublePrecision('bask_day_f'),
    baskNight: doublePrecision('bask_night_f'),
    rhpDay: doublePrecision('rhp_day_f'),
    rhpNight: doublePrecision('rhp_night_f'),
    lowAlarm: doublePrecision('low_alarm_f'),
    highAlarm: doublePrecision('high_alarm_f'),
    offLevels: text('off_levels').array().$type<Level[]>().notNull().default([]),
    position: integer('position').notNull().default(0),
    createdAt: createdAt(),
  },
  t => [index('snakes_home_idx').on(t.homeId)],
);

export const snakeLogs = pgTable(
  'snake_logs',
  {
    id: id(),
    snakeId: uuid('snake_id')
      .notNull()
      .references(() => snakes.id, {onDelete: 'cascade'}),
    userId: uuid('user_id').references(() => users.id, {onDelete: 'set null'}),
    type: logType('type').notNull(),
    at: timestamp('at', {withTimezone: true}).notNull().defaultNow(),
    value: doublePrecision('value'),
    notes: text('notes'),
    remindedAt: timestamp('reminded_at', {withTimezone: true}),
  },
  t => [index('snake_logs_snake_at_idx').on(t.snakeId, t.at)],
);

export const snakeAlerts = pgTable(
  'snake_alerts',
  {
    snakeId: uuid('snake_id')
      .notNull()
      .references(() => snakes.id, {onDelete: 'cascade'}),
    key: text('key').notNull(),
    since: timestamp('since', {withTimezone: true}).notNull(),
    seenAt: timestamp('seen_at', {withTimezone: true}).notNull(),
    notifiedAt: timestamp('notified_at', {withTimezone: true}),
  },
  t => [primaryKey({columns: [t.snakeId, t.key]})],
);

export const devices = pgTable(
  'devices',
  {
    id: id(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, {onDelete: 'cascade'}),
    kind: deviceKind('kind').notNull(),
    name: text('name').notNull(),
    externalId: text('external_id'),
    host: text('host'),
    model: text('model'),
    firmware: text('firmware'),
    lastError: text('last_error'),
    powerResets: integer('power_resets'),
    channelLabels: jsonb('channel_labels').$type<Record<string, string>>(),
    channelErrors: jsonb('channel_errors').$type<Record<string, string>>(),
    lastSeenAt: timestamp('last_seen_at', {withTimezone: true}),
    syncPausedAt: timestamp('sync_paused_at', {withTimezone: true}),
    createdAt: createdAt(),
  },
  t => [index('devices_owner_idx').on(t.ownerId), uniqueIndex('devices_owner_kind_ext_idx').on(t.ownerId, t.kind, t.externalId)],
);

export const webhooks = pgTable(
  'webhooks',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {onDelete: 'cascade'}),
    deviceId: uuid('device_id')
      .notNull()
      .references(() => devices.id, {onDelete: 'cascade'}),
    provider: webhookProvider('provider').notNull(),
    apiKey: text('api_key').notNull().unique(),
    lastReceivedAt: timestamp('last_received_at', {withTimezone: true}),
    createdAt: createdAt(),
  },
  t => [index('webhooks_device_idx').on(t.deviceId), index('webhooks_user_idx').on(t.userId)],
);

export const snakeSensors = pgTable(
  'snake_sensors',
  {
    snakeId: uuid('snake_id')
      .notNull()
      .references(() => snakes.id, {onDelete: 'cascade'}),
    deviceId: uuid('device_id')
      .notNull()
      .references(() => devices.id, {onDelete: 'cascade'}),
    channel: text('channel').notNull(),
    role: text('role').$type<SensorRole>(),
  },
  t => [primaryKey({columns: [t.snakeId, t.deviceId, t.channel]}), index('snake_sensors_device_idx').on(t.deviceId, t.channel)],
);

export const readings = pgTable(
  'readings',
  {
    deviceId: uuid('device_id')
      .notNull()
      .references(() => devices.id, {onDelete: 'cascade'}),
    channel: text('channel').notNull(),
    metric: text('metric').$type<Metric>().notNull(),
    value: doublePrecision('value').notNull(),
    at: timestamp('at', {withTimezone: true}).notNull().defaultNow(),
  },
  t => [index('readings_device_at_idx').on(t.deviceId, t.at)],
);

export const readings5m = pgMaterializedView('readings_5m', {
  deviceId: uuid('device_id').notNull(),
  channel: text('channel').notNull(),
  metric: text('metric').$type<Metric>().notNull(),
  bucket: timestamp('bucket', {withTimezone: true}).notNull(),
  avg: doublePrecision('avg').notNull(),
  min: doublePrecision('min').notNull(),
  max: doublePrecision('max').notNull(),
}).existing();

export const rawUploads = pgTable('raw_uploads', {
  id: id(),
  deviceId: uuid('device_id').references(() => devices.id, {onDelete: 'cascade'}),
  contentType: text('content_type'),
  headers: jsonb('headers'),
  body: text('body').notNull(),
  receivedAt: timestamp('received_at', {withTimezone: true}).notNull().defaultNow(),
});

export const bridgeLogs = pgTable(
  'bridge_logs',
  {
    id: bigserial('id', {mode: 'number'}).primaryKey(),
    bridgeId: uuid('bridge_id')
      .notNull()
      .references(() => bridges.id, {onDelete: 'cascade'}),
    at: timestamp('at', {withTimezone: true}).notNull(),
    message: text('message').notNull(),
  },
  t => [index('bridge_logs_bridge_id_idx').on(t.bridgeId, t.id)],
);

export const adminLogins = pgTable(
  'admin_logins',
  {
    id: id(),
    adminId: uuid('admin_id').references(() => users.id, {onDelete: 'set null'}),
    userId: uuid('user_id').references(() => users.id, {onDelete: 'set null'}),
    createdAt: createdAt(),
    expiresAt: timestamp('expires_at', {withTimezone: true}).notNull(),
    endedAt: timestamp('ended_at', {withTimezone: true}),
  },
  t => [index('admin_logins_user_idx').on(t.userId, t.createdAt)],
);

export const jobRuns = pgTable(
  'job_runs',
  {
    id: bigserial('id', {mode: 'number'}).primaryKey(),
    job: text('job').notNull(),
    trigger: text('trigger').$type<JobTrigger>().notNull(),
    status: text('status').$type<JobStatus>().notNull(),
    startedBy: uuid('started_by').references(() => users.id, {onDelete: 'set null'}),
    startedAt: timestamp('started_at', {withTimezone: true}).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', {withTimezone: true}),
    summary: jsonb('summary').$type<JobSummary>().notNull().default({}),
    events: jsonb('events').$type<JobEvent[]>().notNull().default([]),
    error: text('error'),
  },
  t => [index('job_runs_job_idx').on(t.job, t.id.desc())],
);

export {bridges};
export {notificationDeliveries, notifications} from '@ex-operato/api-kit';

export type DeviceRow = typeof devices.$inferSelect;
export type WebhookRow = typeof webhooks.$inferSelect;
