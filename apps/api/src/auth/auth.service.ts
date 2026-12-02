import {eq} from 'drizzle-orm';
import {users} from '../db/schema';
import {TokenService} from './token.service';
import {errorMessage} from '../common/errors';
import {avatarUrl} from '../discord/discord.api';
import {HomeService} from '../home/home.service';
import type {AuthResponse, Me} from '@snake/shared';
import {DB, type Db, type Tx} from '../db/db.module';
import {WELCOME} from '../notification/notification.provider';
import {NotificationService} from '../notification/notification.service';
import {DiscordOAuthService, type DiscordGrant} from '../discord/discord-oauth.service';
import {BadGatewayException, ConflictException, ForbiddenException, Inject, Injectable, Logger, UnauthorizedException} from '@nestjs/common';

const userCols = {
  id: users.id,
  discordId: users.discordId,
  username: users.username,
  email: users.email,
  displayName: users.displayName,
  avatar: users.avatar,
  discordAppInstalled: users.discordAppInstalled,
};
type UserRow = Pick<typeof users.$inferSelect, keyof typeof userCols>;
interface Profile {
  discordId: string;
  username: string;
  email: string;
  displayName: string;
  avatar: string | null;
  discordAppInstalled: boolean;
}

const EMAIL_TAKEN = 'That email is already linked to a different Discord account.';
const isUniqueViolation = (e: unknown) => (e as {code?: string})?.code === '23505';

const toMe = (u: UserRow): Me => ({
  id: u.id,
  username: u.username,
  email: u.email,
  displayName: u.displayName,
  avatarUrl: avatarUrl(u.discordId, u.avatar),
  discordAppInstalled: u.discordAppInstalled,
});

@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);

  constructor(
    @Inject(DB) private db: Db,
    private tokens: TokenService,
    private discord: DiscordOAuthService,
    private home: HomeService,
    private notifications: NotificationService,
  ) {}

  async discordLogin(code: string): Promise<AuthResponse> {
    const profile = toProfile(await this.redeem(code));
    const {user, newlyInstalled} = await this.upsert(profile).catch((e: unknown) => {
      throw isUniqueViolation(e) ? new ConflictException(EMAIL_TAKEN) : e;
    });
    if (newlyInstalled) void this.notifications.notify(user.id, WELCOME);
    return {token: await this.tokens.issue(user.id), user: toMe(user)};
  }

  async me(userId: string): Promise<Me> {
    const [u] = await this.db.select(userCols).from(users).where(eq(users.id, userId));
    if (!u) throw new UnauthorizedException();
    return toMe(u);
  }

  private async redeem(code: string): Promise<DiscordGrant> {
    try {
      return await this.discord.redeem(code);
    } catch (e) {
      this.log.warn(`Discord sign-in failed: ${errorMessage(e)}`);
      throw new BadGatewayException('Discord sign-in failed. Please try again.');
    }
  }

  private upsert(profile: Profile) {
    return this.db.transaction(async tx => {
      const existing = await this.findExisting(tx, profile);
      if (existing) {
        const [user] = await tx.update(users).set(profile).where(eq(users.id, existing.id)).returning(userCols);
        return {user: user!, newlyInstalled: profile.discordAppInstalled && !existing.discordAppInstalled};
      }
      const [user] = await tx.insert(users).values(profile).returning(userCols);
      await this.home.create(user!.id, `${user!.displayName}'s Collection`, tx);
      return {user: user!, newlyInstalled: profile.discordAppInstalled};
    });
  }

  private async findExisting(tx: Tx, profile: Profile) {
    const cols = {id: users.id, discordId: users.discordId, discordAppInstalled: users.discordAppInstalled};
    const [byDiscord] = await tx.select(cols).from(users).where(eq(users.discordId, profile.discordId));
    if (byDiscord) return byDiscord;
    const [byEmail] = await tx.select(cols).from(users).where(eq(users.email, profile.email));
    if (byEmail?.discordId) throw new ConflictException(EMAIL_TAKEN);
    return byEmail;
  }
}

function toProfile({profile: d, appInstalled}: DiscordGrant): Profile {
  if (!d.email || !d.verified) throw new ForbiddenException('Your Discord account needs a verified email address to sign in.');
  return {
    discordId: d.id,
    username: d.username,
    email: d.email.toLowerCase(),
    displayName: d.global_name || d.username,
    avatar: d.avatar,
    discordAppInstalled: appInstalled,
  };
}
