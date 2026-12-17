import type {Response} from 'express';
import {BridgeSyncInput} from '@snake/shared';
import {BridgeService} from './bridge.service';
import {AccessService} from '../common/access.service';
import {Controller, Get, HttpCode, Param, Post, Query, Res} from '@nestjs/common';
import {BridgeAuth, type BridgeRecord, BridgeService as KitBridgeService, CurrentBridge, UserId, ZodBody} from '@ex-operato/api-kit';

@Controller('bridge')
export class BridgeController {
  constructor(
    private bridge: BridgeService,
    private bridges: KitBridgeService,
    private access: AccessService,
  ) {}

  @Get('bridges/:id/logs')
  logs(@UserId() u: string, @Param('id') id: string, @Query('before') before?: string) {
    return this.bridge.logs(u, id, before);
  }

  @Post('devices/:id/resume')
  @HttpCode(200)
  async resume(@UserId() u: string, @Param('id') id: string) {
    await this.bridge.resume(await this.access.ownedDevice(u, id));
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
