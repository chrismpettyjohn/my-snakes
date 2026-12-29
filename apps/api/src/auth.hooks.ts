import {eq} from 'drizzle-orm';
import {users} from './db/schema';
import {HomeService} from './home/home.service';
import {DB, type Db, type Tx} from './db/db.module';
import {ForbiddenException, Inject, Injectable} from '@nestjs/common';
import type {AuthHooks, KitTx, SignedInUser} from '@ex-operato/api-kit';

@Injectable()
export class SnakeAuthHooks implements AuthHooks {
  constructor(
    private home: HomeService,
    @Inject(DB) private db: Db,
  ) {}

  async onUserCreated(user: SignedInUser, tx: KitTx) {
    await this.home.create(user.id, `${user.displayName}'s Collection`, tx as unknown as Tx);
  }

  async onSignIn(user: SignedInUser) {
    const [row] = await this.db.select({disabledAt: users.disabledAt}).from(users).where(eq(users.id, user.id));
    if (row?.disabledAt) throw new ForbiddenException('This account is disabled.');
  }
}
