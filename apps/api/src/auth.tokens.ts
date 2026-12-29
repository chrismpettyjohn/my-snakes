import {and, eq} from 'drizzle-orm';
import {decodeJwt, SignJWT} from 'jose';
import {alias} from 'drizzle-orm/pg-core';
import {DB, type Db} from './db/db.module';
import {adminLogins, users} from './db/schema';
import {Inject, Injectable} from '@nestjs/common';
import {API_KIT_OPTIONS, TokenService, type ApiKitOptions} from '@ex-operato/api-kit';

export interface SnakeSession {
  userId: string;
  expiresAt: number;
  isAdmin: boolean;
  loginAsId: string | null;
}

@Injectable()
export class SnakeTokenService extends TokenService {
  @Inject(DB) private readonly appDb: Db;
  @Inject(API_KIT_OPTIONS) private readonly kit: ApiKitOptions;

  override async session(token: string): Promise<SnakeSession> {
    const session = await super.session(token);
    const {act, jti} = decodeJwt<{act?: {sub?: string}}>(token);
    const [user] = await this.appDb.select({isAdmin: users.isAdmin, disabledAt: users.disabledAt}).from(users).where(eq(users.id, session.userId));
    if (!user || user.disabledAt) throw new Error('Account disabled');
    if (!act) return {...session, isAdmin: user.isAdmin, loginAsId: null};
    if (!act.sub || !jti) throw new Error('Malformed login-as token');
    await this.checkLoginAs(jti, act.sub, session.userId);
    return {...session, isAdmin: false, loginAsId: jti};
  }

  issueLoginAs(login: {id: string; adminId: string; userId: string; expiresAt: Date}): Promise<string> {
    return new SignJWT({act: {sub: login.adminId}})
      .setProtectedHeader({alg: 'HS256'})
      .setSubject(login.userId)
      .setJti(login.id)
      .setIssuedAt()
      .setExpirationTime(login.expiresAt)
      .sign(new TextEncoder().encode(this.kit.jwtSecret));
  }

  private async checkLoginAs(id: string, adminId: string, userId: string) {
    const admin = alias(users, 'admin');
    const [login] = await this.appDb
      .select({endedAt: adminLogins.endedAt, isAdmin: admin.isAdmin, disabledAt: admin.disabledAt})
      .from(adminLogins)
      .innerJoin(admin, eq(admin.id, adminLogins.adminId))
      .where(and(eq(adminLogins.id, id), eq(adminLogins.adminId, adminId), eq(adminLogins.userId, userId)));
    if (!login || login.endedAt || !login.isAdmin || login.disabledAt) throw new Error('Login-as session ended');
  }
}
