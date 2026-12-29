import type {Response} from 'express';
import {BridgeService} from './bridge.service';
import {AccessService} from '../common/access.service';
import {BridgeHostInput, BridgeLogQuery, BridgeSyncInput} from '@snake/shared';
import {Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Res} from '@nestjs/common';
import {BridgeAuth, type BridgeRecord, BridgeService as KitBridgeService, CurrentBridge, UserId, ZodBody, ZodPipe} from '@ex-operato/api-kit';

@Controller('bridge')
export class BridgeController {
  constructor(
    private bridge: BridgeService,
    private bridges: KitBridgeService,
    private access: AccessService,
  ) {}

  @Get('bridges/:id/logs')
  logs(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Query(new ZodPipe(BridgeLogQuery)) query: BridgeLogQuery) {
    return this.bridge.logs(u, id, query);
  }

  @Post('bridges/:id/scan')
  @HttpCode(200)
  async scan(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.bridge.scan(u, id);
    return {ok: true};
  }

  @Get('devices/:id/logs')
  async deviceLogs(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Query(new ZodPipe(BridgeLogQuery)) query: BridgeLogQuery) {
    return this.bridge.deviceLogs(u, await this.access.ownedDevice(u, id), query);
  }

  @Post('devices/:id/resume')
  @HttpCode(200)
  async resume(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.bridge.resume(await this.access.ownedDevice(u, id));
    return {ok: true};
  }

  @Post('devices/:id/sync')
  @HttpCode(200)
  async syncNow(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.bridge.syncNow(await this.access.ownedDevice(u, id));
    return {ok: true};
  }

  @Get('devices/:id/raw-status')
  async rawStatus(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.bridge.syncNow(await this.access.ownedDevice(u, id));
  }

  @Put('devices/:id/host')
  async setHost(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @ZodBody(BridgeHostInput) body: BridgeHostInput) {
    await this.bridge.setHost(await this.access.ownedDevice(u, id), body.host);
    return {ok: true};
  }

  @BridgeAuth()
  @Post('sync')
  @HttpCode(200)
  async sync(@CurrentBridge() b: BridgeRecord, @ZodBody(BridgeSyncInput) body: BridgeSyncInput, @Res({passthrough: true}) res: Response) {
    await this.bridges.checkIn(b.id, body);
    await this.bridges.stampAgentVersion(res);
    return this.bridge.sync(b.userId, body);
  }
}
