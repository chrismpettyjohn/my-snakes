import {UserId} from '@ex-operato/api-kit';
import {HomeService} from './home.service';
import {ZodPipe} from '@ex-operato/api-kit';
import {StatusService} from './status.service';
import {AccessService} from '../common/access.service';
import {CreateHomeInput, InviteMemberInput, UpdateHomeInput} from '@snake/shared';
import {Body, Controller, Get, Param, ParseUUIDPipe, Post, Put} from '@nestjs/common';

@Controller('homes')
export class HomeController {
  constructor(
    private home: HomeService,
    private access: AccessService,
    private status: StatusService,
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
    return {ok: true};
  }

  @Get(':homeId/status')
  async homeStatus(@UserId() userId: string, @Param('homeId', ParseUUIDPipe) homeId: string) {
    await this.access.role(userId, homeId);
    return this.status.forHome(homeId);
  }
}
