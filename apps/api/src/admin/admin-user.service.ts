import {DB, type Db} from '../db/db.module';
import {HomeService} from '../home/home.service';
import type {SnakeTokenService} from '../auth.tokens';
import {and, count, desc, eq, inArray, sql} from 'drizzle-orm';
import {adminUserColumns, toAdminUser} from './admin-list.service';
import {adminLogins, bridges, homeMembers, homes, users} from '../db/schema';
import type {AdminUserDetail, AdminUserInput, Created, LoginAsResponse} from '@snake/shared';
import {BadRequestException, ConflictException, Inject, Injectable, NotFoundException} from '@nestjs/common';
import {AuthService, BridgeService, passwordTokens, pushSubscriptions, RealtimeService, TokenService} from '@ex-operato/api-kit';

const LOGIN_AS_MS = 60 * 60_000;
const LOGINS_SHOWN = 20;

const emailTaken = (e: unknown): never => {
  if ((e as {code?: string} | null)?.code === '23505') throw new ConflictException('Another account already uses this email.');
  throw e;
};

@Injectable()
export class AdminUserService {
  constructor(
    @Inject(DB) private db: Db,
    private auth: AuthService,
    private home: HomeService,
    private bridges: BridgeService,
    private realtime: RealtimeService,
    @Inject(TokenService) private tokens: SnakeTokenService,
  ) {}

  async detail(id: string): Promise<AdminUserDetail> {
    const [row] = await this.db
      .select({
        ...adminUserColumns,
        hasPassword: sql<boolean>`"users"."password_hash" is not null`,
        goveeConfigured: sql<boolean>`"users"."govee_api_key_enc" is not null`,
        goveeLastSyncAt: users.goveeLastSyncAt,
        goveeLastError: users.goveeLastError,
      })
      .from(users)
      .where(eq(users.id, id));
    if (!row) throw new NotFoundException('User not found');
    const [push, bridgeRows, sharedOwned, logins] = await Promise.all([
      this.db.select({n: count()}).from(pushSubscriptions).where(eq(pushSubscriptions.userId, id)),
      this.bridges.list(id),
      this.db
        .select({name: homes.name, members: sql<number>`count(*)::int - 1`})
        .from(homes)
        .innerJoin(homeMembers, eq(homeMembers.homeId, homes.id))
        .where(inArray(homes.id, this.ownedHomes(id)))
        .groupBy(homes.id)
        .having(sql`count(*) > 1`),
      this.db
        .select({login: adminLogins, admin: {id: users.id, name: users.displayName}})
        .from(adminLogins)
        .leftJoin(users, eq(users.id, adminLogins.adminId))
        .where(eq(adminLogins.userId, id))
        .orderBy(desc(adminLogins.createdAt))
        .limit(LOGINS_SHOWN),
    ]);
    const {hasPassword, goveeConfigured, goveeLastSyncAt, goveeLastError, ...user} = row;
    return {
      ...toAdminUser(user),
      hasPassword,
      pushDevices: push[0]?.n ?? 0,
      govee: {configured: goveeConfigured, lastSyncAt: goveeLastSyncAt?.toISOString() ?? null, lastError: goveeLastError},
      bridges: bridgeRows.map(b => ({
        id: b.id,
        hostname: b.hostname,
        lastSeenAt: b.lastSeenAt?.toISOString() ?? null,
        online: this.bridges.isOnline(b),
      })),
      sharedOwned,
      logins: logins.map(({login: l, admin}) => ({
        id: l.id,
        admin,
        createdAt: l.createdAt.toISOString(),
        expiresAt: l.expiresAt.toISOString(),
        endedAt: l.endedAt?.toISOString() ?? null,
      })),
    };
  }

  async create(input: AdminUserInput, ip: string): Promise<Created> {
    const user = await this.db
      .transaction(async tx => {
        const [u] = await tx.insert(users).values(input).returning({id: users.id});
        await this.home.create(u!.id, `${input.displayName}'s Collection`, tx);
        return u!;
      })
      .catch(emailTaken);
    await this.auth.forgot(input.email, ip);
    return user;
  }

  async update(id: string, input: AdminUserInput) {
    const before = await this.user(id);
    await this.db
      .transaction(async tx => {
        if (before.email === input.email) return tx.update(users).set({displayName: input.displayName}).where(eq(users.id, id));
        await tx
          .update(users)
          .set({...input, emailVerifiedAt: null})
          .where(eq(users.id, id));
        await tx.delete(passwordTokens).where(eq(passwordTokens.userId, id));
      })
      .catch(emailTaken);
  }

  async setAdmin(adminId: string, id: string, on: boolean) {
    this.notSelf(adminId, id);
    await this.user(id);
    await this.db.update(users).set({isAdmin: on}).where(eq(users.id, id));
  }

  async setDisabled(adminId: string, id: string, on: boolean) {
    this.notSelf(adminId, id);
    await this.user(id);
    await this.db
      .update(users)
      .set({disabledAt: on ? new Date() : null})
      .where(eq(users.id, id));
    if (on) await this.signOut(id);
  }

  async signOut(id: string) {
    await this.user(id);
    const nextSecond = new Date((Math.floor(Date.now() / 1000) + 1) * 1000);
    await this.db.transaction(async tx => {
      await tx.update(users).set({tokensValidAfter: nextSecond}).where(eq(users.id, id));
      await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, id));
    });
    this.realtime.notify(id, {type: 'homes'});
  }

  async sendPasswordEmail(id: string, ip: string) {
    await this.auth.forgot((await this.user(id)).email, ip);
  }

  async remove(adminId: string, id: string) {
    this.notSelf(adminId, id);
    await this.user(id);
    const [bridgeRows, affected] = await Promise.all([
      this.db.select({id: bridges.id}).from(bridges).where(eq(bridges.userId, id)),
      this.db
        .selectDistinct({userId: homeMembers.userId})
        .from(homeMembers)
        .where(inArray(homeMembers.homeId, this.db.select({id: homeMembers.homeId}).from(homeMembers).where(eq(homeMembers.userId, id)))),
    ]);
    await this.db.transaction(async tx => {
      await tx.delete(homes).where(inArray(homes.id, this.ownedHomes(id)));
      await tx.delete(users).where(eq(users.id, id));
    });
    for (const b of bridgeRows) this.bridges.disconnect(b.id);
    this.realtime.notify(
      affected.map(a => a.userId),
      {type: 'homes'},
    );
  }

  async loginAs(adminId: string, id: string): Promise<LoginAsResponse> {
    this.notSelf(adminId, id);
    const user = await this.user(id);
    if (user.disabledAt) throw new BadRequestException('Enable this account before logging in as them.');
    const expiresAt = new Date(Date.now() + LOGIN_AS_MS);
    const [login] = await this.db.insert(adminLogins).values({adminId, userId: id, expiresAt}).returning({id: adminLogins.id});
    return {id: login!.id, token: await this.tokens.issueLoginAs({id: login!.id, adminId, userId: id, expiresAt})};
  }

  private ownedHomes(userId: string) {
    return this.db
      .select({id: homeMembers.homeId})
      .from(homeMembers)
      .where(and(eq(homeMembers.userId, userId), eq(homeMembers.role, 'owner')));
  }

  private notSelf(adminId: string, id: string) {
    if (adminId === id) throw new BadRequestException('You can’t do this to your own account.');
  }

  private async user(id: string) {
    const [u] = await this.db.select({email: users.email, disabledAt: users.disabledAt}).from(users).where(eq(users.id, id));
    if (!u) throw new NotFoundException('User not found');
    return u;
  }
}
