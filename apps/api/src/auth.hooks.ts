import type {Tx} from './db/db.module';
import {Injectable} from '@nestjs/common';
import {HomeService} from './home/home.service';
import type {AuthHooks, KitTx, SignedInUser} from '@ex-operato/api-kit';

@Injectable()
export class SnakeAuthHooks implements AuthHooks {
  constructor(private home: HomeService) {}

  async onUserCreated(user: SignedInUser, tx: KitTx) {
    await this.home.create(user.id, `${user.displayName}'s Collection`, tx as unknown as Tx);
  }
}
