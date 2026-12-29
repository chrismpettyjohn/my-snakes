import {UserId} from '@ex-operato/api-kit';
import {HomeService} from './home.service';
import {ZodPipe} from '@ex-operato/api-kit';
import {StatusService} from './status.service';
import {LiveService} from '../common/live.service';
import {AccessService} from '../common/access.service';
import {CreateHomeInput, InviteMemberInput, UpdateHomeInput} from '@snake/shared';
import {Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put} from '@nestjs/common';

@Controller('homes')
export class HomeController {
  constructor(
    private home: HomeService,
    private access: AccessService,
    private status: StatusService,
    private live: LiveService,
  ) {}

  @Get()
  list(@UserId() userId: string) {
    return this.home.forUser(userId);
  }

  @Post()
  create(@UserId() userId: string, @Body(new ZodPipe(CreateHomeInput)) body: CreateHomeInput) {
    return this.home.create(userId, body.name);
  }

  @Put(':homeId')
  async update(@UserId() userId: string, @Param('homeId', ParseUUIDPipe) homeId: string, @Body(new ZodPipe(UpdateHomeInput)) body: UpdateHomeInput) {
    await this.access.requireOwner(userId, homeId);
    await this.home.update(homeId, body);
    await this.live.membersChanged(homeId);
    return {ok: true};
  }

  @Get(':homeId/members')
  async members(@UserId() userId: string, @Param('homeId', ParseUUIDPipe) homeId: string) {
    await this.access.role(userId, homeId);
    return this.home.members(homeId);
  }

  @Post(':homeId/members')
  async invite(
    @UserId() userId: string,
    @Param('homeId', ParseUUIDPipe) homeId: string,
    @Body(new ZodPipe(InviteMemberInput)) body: InviteMemberInput,
  ) {
    await this.access.requireOwner(userId, homeId);
    await this.home.addMember(homeId, body.email);
    await this.live.membersChanged(homeId);
    return {ok: true};
  }

  @Delete(':homeId/members/:memberId')
  async removeMember(@UserId() userId: string, @Param('homeId', ParseUUIDPipe) homeId: string, @Param('memberId', ParseUUIDPipe) memberId: string) {
    if (memberId === userId) await this.access.role(userId, homeId);
    else await this.access.requireOwner(userId, homeId);
    await this.home.removeMember(homeId, memberId);
    await this.live.membersChanged(homeId, memberId);
    return {ok: true};
  }

  @Get(':homeId/status')
  async homeStatus(@UserId() userId: string, @Param('homeId', ParseUUIDPipe) homeId: string) {
    await this.access.role(userId, homeId);
    return this.status.forHome(homeId);
  }
}
