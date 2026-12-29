import {HomeService} from './home.service';
import {StatusService} from './status.service';
import {LiveService} from '../common/live.service';
import {UserId, ZodBody} from '@ex-operato/api-kit';
import {AccessService} from '../common/access.service';
import {Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put} from '@nestjs/common';
import {CreateHomeInput, InviteMemberInput, UpdateHomeInput, type Home, type Member, type Ok, type SnakeStatus} from '@snake/shared';

@Controller('homes')
export class HomeController {
  constructor(
    private home: HomeService,
    private access: AccessService,
    private status: StatusService,
    private live: LiveService,
  ) {}

  @Get()
  list(@UserId() userId: string): Promise<Home[]> {
    return this.home.forUser(userId);
  }

  @Post()
  create(@UserId() userId: string, @ZodBody(CreateHomeInput) body: CreateHomeInput): Promise<Home> {
    return this.home.create(userId, body.name);
  }

  @Put(':homeId')
  async update(
    @UserId() userId: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @ZodBody(UpdateHomeInput) body: UpdateHomeInput,
  ): Promise<Ok> {
    await this.access.requireOwner(userId, homeId);
    await this.home.update(homeId, body);
    await this.live.membersChanged(homeId);
    return {ok: true};
  }

  @Get(':homeId/members')
  async members(@UserId() userId: string, @Param('homeId', ParseUUIDPipe) homeId: string): Promise<Member[]> {
    await this.access.role(userId, homeId);
    return this.home.members(homeId);
  }

  @Post(':homeId/members')
  async invite(
    @UserId() userId: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @ZodBody(InviteMemberInput) body: InviteMemberInput,
  ): Promise<Ok> {
    await this.access.requireOwner(userId, homeId);
    await this.home.addMember(homeId, body.email);
    await this.live.membersChanged(homeId);
    return {ok: true};
  }

  @Delete(':homeId/members/:memberId')
  async removeMember(
    @UserId() userId: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ): Promise<Ok> {
    if (memberId === userId) await this.access.role(userId, homeId);
    else await this.access.requireOwner(userId, homeId);
    await this.home.removeMember(homeId, memberId);
    await this.live.membersChanged(homeId, memberId);
    return {ok: true};
  }

  @Get(':homeId/status')
  async homeStatus(@UserId() userId: string, @Param('homeId', ParseUUIDPipe) homeId: string): Promise<SnakeStatus[]> {
    await this.access.role(userId, homeId);
    return this.status.forHome(homeId);
  }
}
