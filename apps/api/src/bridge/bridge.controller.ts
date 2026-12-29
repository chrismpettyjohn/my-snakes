import type {Response} from 'express';
import {BridgeService} from './bridge.service';
import {AccessService} from '../common/access.service';
import {Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Res} from '@nestjs/common';
import {BridgeAuth, type BridgeRecord, BridgeService as KitBridgeService, CurrentBridge, UserId, ZodBody, ZodQuery} from '@ex-operato/api-kit';
import {
  BridgeHostInput,
  BridgeLogQuery,
  BridgeSyncInput,
  type BridgeLogPage,
  type BridgeSyncResult,
  type Ok,
  type RawStatusUpload,
} from '@snake/shared';

@Controller('bridge')
export class BridgeController {
  constructor(
    private bridge: BridgeService,
    private bridges: KitBridgeService,
    private access: AccessService,
  ) {}

  @Get('bridges/:id/logs')
  logs(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @ZodQuery(BridgeLogQuery) query: BridgeLogQuery): Promise<BridgeLogPage> {
    return this.bridge.logs(u, id, query);
  }

  @Post('bridges/:id/scan')
  @HttpCode(200)
  async scan(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string): Promise<Ok> {
    await this.bridge.scan(u, id);
    return {ok: true};
  }

  @Get('devices/:id/logs')
  async deviceLogs(
    @UserId() u: string,
    @Param('id', ParseUUIDPipe) id: string,
    @ZodQuery(BridgeLogQuery) query: BridgeLogQuery,
  ): Promise<BridgeLogPage> {
    return this.bridge.deviceLogs(u, await this.access.ownedDevice(u, id), query);
  }

  @Post('devices/:id/resume')
  @HttpCode(200)
  async resume(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string): Promise<Ok> {
    await this.bridge.resume(await this.access.ownedDevice(u, id));
    return {ok: true};
  }

  @Post('devices/:id/sync')
  @HttpCode(200)
  async syncNow(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string): Promise<Ok> {
    await this.bridge.syncNow(await this.access.ownedDevice(u, id));
    return {ok: true};
  }

  @Get('devices/:id/raw-status')
  async rawStatus(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string): Promise<RawStatusUpload> {
    return this.bridge.syncNow(await this.access.ownedDevice(u, id));
  }

  @Put('devices/:id/host')
  async setHost(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @ZodBody(BridgeHostInput) body: BridgeHostInput): Promise<Ok> {
    await this.bridge.setHost(await this.access.ownedDevice(u, id), body.host);
    return {ok: true};
  }

  @BridgeAuth()
  @Post('sync')
  @HttpCode(200)
  async sync(
    @CurrentBridge() b: BridgeRecord,
    @ZodBody(BridgeSyncInput) body: BridgeSyncInput,
    @Res({passthrough: true}) res: Response,
  ): Promise<BridgeSyncResult> {
    await this.bridges.checkIn(b.id, body);
    await this.bridges.stampAgentVersion(res);
    return this.bridge.sync(b.userId, body);
  }
}
