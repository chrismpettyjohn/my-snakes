import {DB, type Db} from '../db/db.module';
import {Inject, Injectable} from '@nestjs/common';
import {bridges, devices, homeMembers, homes, snakes, snakeSensors, users} from '../db/schema';
import {and, asc, count, desc, eq, exists, ilike, inArray, isNotNull, isNull, not, or, sql, type AnyColumn, type SQL} from 'drizzle-orm';
import {
  ADMIN_PAGE_SIZE,
  type AdminCollection,
  type AdminCollectionQuery,
  type AdminDevice,
  type AdminDeviceQuery,
  type AdminDeviceState,
  type AdminPage,
  type AdminRef,
  type AdminSnake,
  type AdminSnakeQuery,
  type AdminUser,
  type AdminUserQuery,
  type YesNo,
} from '@snake/shared';

const matches = (q: string | undefined, ...columns: AnyColumn[]) =>
  q ? or(...columns.map(c => ilike(c, `%${q.replace(/[\\%_]/g, '\\$&')}%`))) : undefined;

const yesNo = (value: YesNo | undefined, condition: SQL) => (value ? (value === 'yes' ? condition : not(condition)) : undefined);

const deviceState = sql<AdminDeviceState>`case
  when "devices"."sync_paused_at" is not null then 'paused'
  when "devices"."last_error" is not null then 'error'
  when "devices"."last_seen_at" > now() - interval '15 minutes' then 'reporting'
  else 'stale' end`;

export const adminUserColumns = {
  id: users.id,
  email: users.email,
  displayName: users.displayName,
  isAdmin: users.isAdmin,
  disabledAt: users.disabledAt,
  createdAt: users.createdAt,
  collections: sql<number>`(select count(*)::int from home_members m where m.user_id = "users"."id")`,
  snakes: sql<number>`(select count(*)::int from snakes s join home_members m on m.home_id = s.home_id where m.user_id = "users"."id")`,
  devices: sql<number>`(select count(*)::int from devices d where d.owner_id = "users"."id")`,
};

type UserRow = Omit<AdminUser, 'createdAt' | 'disabledAt'> & {createdAt: Date; disabledAt: Date | null};

export const toAdminUser = (u: UserRow): AdminUser => ({
  ...u,
  disabledAt: u.disabledAt?.toISOString() ?? null,
  createdAt: u.createdAt.toISOString(),
});

@Injectable()
export class AdminListService {
  constructor(@Inject(DB) private db: Db) {}

  async users(q: AdminUserQuery): Promise<AdminPage<AdminUser>> {
    const where = and(
      matches(q.q, users.displayName, users.email),
      q.status ? (q.status === 'disabled' ? isNotNull(users.disabledAt) : isNull(users.disabledAt)) : undefined,
      yesNo(q.admin, eq(users.isAdmin, true)),
      yesNo(q.govee, isNotNull(users.goveeApiKeyEnc)),
      yesNo(q.bridge, exists(this.db.select({id: bridges.id}).from(bridges).where(eq(bridges.userId, users.id)))),
    );
    const [rows, [total]] = await Promise.all([
      this.db.select(adminUserColumns).from(users).where(where).orderBy(desc(users.createdAt), asc(users.id)).limit(ADMIN_PAGE_SIZE).offset(q.offset),
      this.db.select({n: count()}).from(users).where(where),
    ]);
    return {items: rows.map(toAdminUser), total: total?.n ?? 0};
  }

  async collections(q: AdminCollectionQuery): Promise<AdminPage<AdminCollection>> {
    const where = and(
      matches(q.q, homes.name),
      q.user ? inArray(homes.id, this.homesOf(q.user)) : undefined,
      yesNo(q.shared, sql`(select count(*) from home_members m where m.home_id = ${homes.id}) > 1`),
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          id: homes.id,
          name: homes.name,
          icon: homes.icon,
          color: homes.color,
          createdAt: homes.createdAt,
          snakes: sql<number>`(select count(*)::int from snakes s where s.home_id = "homes"."id")`,
        })
        .from(homes)
        .where(where)
        .orderBy(asc(homes.name), asc(homes.id))
        .limit(ADMIN_PAGE_SIZE)
        .offset(q.offset),
      this.db.select({n: count()}).from(homes).where(where),
    ]);
    const members = await this.members(rows.map(r => r.id));
    return {
      total: total?.n ?? 0,
      items: rows.map(r => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        members: members.filter(m => m.homeId === r.id).map(({id, name, role}) => ({id, name, role})),
      })),
    };
  }

  async snakes(q: AdminSnakeQuery): Promise<AdminPage<AdminSnake>> {
    const where = and(
      matches(q.q, snakes.name, snakes.species),
      q.user ? inArray(snakes.homeId, this.homesOf(q.user)) : undefined,
      q.collection ? eq(snakes.homeId, q.collection) : undefined,
      q.species ? eq(snakes.species, q.species) : undefined,
      yesNo(q.sensors, exists(this.db.select({id: snakeSensors.snakeId}).from(snakeSensors).where(eq(snakeSensors.snakeId, snakes.id)))),
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          id: snakes.id,
          name: snakes.name,
          species: snakes.species,
          createdAt: snakes.createdAt,
          homeId: homes.id,
          homeName: homes.name,
          sensors: sql<number>`(select count(*)::int from snake_sensors x where x.snake_id = "snakes"."id")`,
        })
        .from(snakes)
        .innerJoin(homes, eq(homes.id, snakes.homeId))
        .where(where)
        .orderBy(asc(snakes.name), asc(snakes.id))
        .limit(ADMIN_PAGE_SIZE)
        .offset(q.offset),
      this.db.select({n: count()}).from(snakes).where(where),
    ]);
    const members = await this.members([...new Set(rows.map(r => r.homeId))]);
    return {
      total: total?.n ?? 0,
      items: rows.map(({homeId, homeName, ...r}) => {
        const owner = members.find(m => m.homeId === homeId && m.role === 'owner');
        return {
          ...r,
          createdAt: r.createdAt.toISOString(),
          collection: {id: homeId, name: homeName},
          owner: owner ? {id: owner.id, name: owner.name} : null,
        };
      }),
    };
  }

  async devices(q: AdminDeviceQuery): Promise<AdminPage<AdminDevice>> {
    const linked = (condition: SQL) =>
      inArray(
        devices.id,
        this.db.select({id: snakeSensors.deviceId}).from(snakeSensors).innerJoin(snakes, eq(snakes.id, snakeSensors.snakeId)).where(condition),
      );
    const where = and(
      matches(q.q, devices.name, devices.model, devices.externalId, devices.host),
      q.user ? eq(devices.ownerId, q.user) : undefined,
      q.collection ? linked(eq(snakes.homeId, q.collection)) : undefined,
      q.snake ? linked(eq(snakes.id, q.snake)) : undefined,
      q.kind ? eq(devices.kind, q.kind) : undefined,
      q.state ? sql`${deviceState} = ${q.state}` : undefined,
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          id: devices.id,
          name: devices.name,
          kind: devices.kind,
          model: devices.model,
          lastError: devices.lastError,
          lastSeenAt: devices.lastSeenAt,
          state: deviceState,
          ownerId: users.id,
          ownerName: users.displayName,
        })
        .from(devices)
        .innerJoin(users, eq(users.id, devices.ownerId))
        .where(where)
        .orderBy(asc(devices.name), asc(devices.id))
        .limit(ADMIN_PAGE_SIZE)
        .offset(q.offset),
      this.db.select({n: count()}).from(devices).where(where),
    ]);
    const links = rows.length
      ? await this.db
          .selectDistinct({deviceId: snakeSensors.deviceId, id: snakes.id, name: snakes.name})
          .from(snakeSensors)
          .innerJoin(snakes, eq(snakes.id, snakeSensors.snakeId))
          .where(
            inArray(
              snakeSensors.deviceId,
              rows.map(r => r.id),
            ),
          )
          .orderBy(snakes.name)
      : [];
    return {
      total: total?.n ?? 0,
      items: rows.map(({ownerId, ownerName, ...r}) => ({
        ...r,
        lastSeenAt: r.lastSeenAt?.toISOString() ?? null,
        owner: {id: ownerId, name: ownerName},
        snakes: links.filter(l => l.deviceId === r.id).map(({id, name}) => ({id, name})),
      })),
    };
  }

  async name(kind: 'user' | 'collection' | 'snake', id: string): Promise<AdminRef | null> {
    const table = {
      user: () => this.db.select({id: users.id, name: users.displayName}).from(users).where(eq(users.id, id)),
      collection: () => this.db.select({id: homes.id, name: homes.name}).from(homes).where(eq(homes.id, id)),
      snake: () => this.db.select({id: snakes.id, name: snakes.name}).from(snakes).where(eq(snakes.id, id)),
    };
    const [row] = await table[kind]();
    return row ?? null;
  }

  async species(): Promise<string[]> {
    const rows = await this.db.selectDistinct({species: snakes.species}).from(snakes).where(isNotNull(snakes.species)).orderBy(snakes.species);
    return rows.map(r => r.species).filter((s): s is string => !!s);
  }

  private homesOf(userId: string) {
    return this.db.select({id: homeMembers.homeId}).from(homeMembers).where(eq(homeMembers.userId, userId));
  }

  private async members(homeIds: string[]) {
    if (!homeIds.length) return [];
    return this.db
      .select({homeId: homeMembers.homeId, id: users.id, name: users.displayName, role: homeMembers.role})
      .from(homeMembers)
      .innerJoin(users, eq(users.id, homeMembers.userId))
      .where(inArray(homeMembers.homeId, homeIds))
      .orderBy(homeMembers.role, users.displayName);
  }
}
