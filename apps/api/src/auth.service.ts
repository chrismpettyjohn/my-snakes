import {eq} from 'drizzle-orm';
import {DB, type Db} from './db/db.module';
import {Inject, Injectable} from '@nestjs/common';
import {GoveeService} from './govee/govee.service';
import {AuthService, passwordTokens, sha256Hex, type AuthResponse, type ChangePasswordInput, type ResetPasswordInput} from '@ex-operato/api-kit';

@Injectable()
export class SnakeAuthService extends AuthService {
  @Inject(DB) private readonly appDb: Db;
  @Inject(GoveeService) private readonly govee: GoveeService;

  override change(userId: string, input: ChangePasswordInput): Promise<AuthResponse> {
    return this.govee.rekey(userId, () => super.change(userId, input));
  }

  override async reset(input: ResetPasswordInput, ip: string): Promise<AuthResponse> {
    const [t] = await this.appDb
      .select({userId: passwordTokens.userId})
      .from(passwordTokens)
      .where(eq(passwordTokens.tokenHash, sha256Hex(input.token)));
    if (!t) return super.reset(input, ip);
    return this.govee.rekey(t.userId, () => super.reset(input, ip));
  }
}
