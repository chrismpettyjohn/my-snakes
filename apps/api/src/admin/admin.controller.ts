import type {Request} from 'express';
import {AdminGuard} from './admin.guard';
import {JobService} from '../job/job.service';
import {AdminListService} from './admin-list.service';
import {AdminUserService} from './admin-user.service';
import {UserId, ZodBody, ZodQuery} from '@ex-operato/api-kit';
import {Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseEnumPipe, ParseUUIDPipe, Post, Put, Req, UseGuards} from '@nestjs/common';
import {
  AdminCollectionQuery,
  AdminDeviceQuery,
  AdminFlagInput,
  AdminNameKind,
  AdminSnakeQuery,
  AdminUserInput,
  AdminUserQuery,
  JobRunQuery,
  type AdminCollection,
  type AdminDevice,
  type AdminPage,
  type AdminRef,
  type AdminSnake,
  type AdminUser,
  type AdminUserDetail,
  type Created,
  type Job,
  type JobRunPage,
  type LoginAsResponse,
  type Ok,
} from '@snake/shared';

const ipOf = (req: Request) => req.ip ?? 'unknown';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private lists: AdminListService,
    private user: AdminUserService,
    private jobs: JobService,
  ) {}

  @Get('users')
  users(@ZodQuery(AdminUserQuery) q: AdminUserQuery): Promise<AdminPage<AdminUser>> {
    return this.lists.users(q);
  }

  @Get('collections')
  collections(@ZodQuery(AdminCollectionQuery) q: AdminCollectionQuery): Promise<AdminPage<AdminCollection>> {
    return this.lists.collections(q);
  }

  @Get('snakes')
  snakes(@ZodQuery(AdminSnakeQuery) q: AdminSnakeQuery): Promise<AdminPage<AdminSnake>> {
    return this.lists.snakes(q);
  }

  @Get('devices')
  devices(@ZodQuery(AdminDeviceQuery) q: AdminDeviceQuery): Promise<AdminPage<AdminDevice>> {
    return this.lists.devices(q);
  }

  @Get('species')
  species(): Promise<string[]> {
    return this.lists.species();
  }

  @Get('names/:kind/:id')
  async name(@Param('kind', new ParseEnumPipe(AdminNameKind.enum)) kind: AdminNameKind, @Param('id', ParseUUIDPipe) id: string): Promise<AdminRef> {
    const found = await this.lists.name(kind, id);
    if (!found) throw new NotFoundException();
    return found;
  }

  @Post('users')
  create(@ZodBody(AdminUserInput) body: AdminUserInput, @Req() req: Request): Promise<Created> {
    return this.user.create(body, ipOf(req));
  }

  @Get('users/:id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<AdminUserDetail> {
    return this.user.detail(id);
  }

  @Put('users/:id')
  async update(@Param('id', ParseUUIDPipe) id: string, @ZodBody(AdminUserInput) body: AdminUserInput): Promise<Ok> {
    await this.user.update(id, body);
    return {ok: true};
  }

  @Delete('users/:id')
  async remove(@UserId() me: string, @Param('id', ParseUUIDPipe) id: string): Promise<Ok> {
    await this.user.remove(me, id);
    return {ok: true};
  }

  @Put('users/:id/admin')
  async setAdmin(@UserId() me: string, @Param('id', ParseUUIDPipe) id: string, @ZodBody(AdminFlagInput) body: AdminFlagInput): Promise<Ok> {
    await this.user.setAdmin(me, id, body.on);
    return {ok: true};
  }

  @Put('users/:id/disabled')
  async setDisabled(@UserId() me: string, @Param('id', ParseUUIDPipe) id: string, @ZodBody(AdminFlagInput) body: AdminFlagInput): Promise<Ok> {
    await this.user.setDisabled(me, id, body.on);
    return {ok: true};
  }

  @Post('users/:id/sign-out')
  @HttpCode(200)
  async signOut(@Param('id', ParseUUIDPipe) id: string): Promise<Ok> {
    await this.user.signOut(id);
    return {ok: true};
  }

  @Post('users/:id/password-email')
  @HttpCode(200)
  async passwordEmail(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request): Promise<Ok> {
    await this.user.sendPasswordEmail(id, ipOf(req));
    return {ok: true};
  }

  @Post('users/:id/login')
  @HttpCode(200)
  loginAs(@UserId() me: string, @Param('id', ParseUUIDPipe) id: string): Promise<LoginAsResponse> {
    return this.user.loginAs(me, id);
  }

  @Get('jobs')
  jobList(): Promise<Job[]> {
    return this.jobs.list();
  }

  @Get('jobs/:key/runs')
  runs(@Param('key') key: string, @ZodQuery(JobRunQuery) q: JobRunQuery): Promise<JobRunPage> {
    return this.jobs.runs(key, q);
  }

  @Post('jobs/:key/run')
  @HttpCode(202)
  runNow(@UserId() me: string, @Param('key') key: string): Promise<Created> {
    return this.jobs.runNow(key, me);
  }
}
