import type {Response} from 'express';
import {BridgeSyncInput} from '@snake/shared';
import {BridgeService} from './bridge.service';
import {Controller, HttpCode, Post, Res} from '@nestjs/common';
import {BridgeAuth, type BridgeRecord, BridgeService as KitBridgeService, CurrentBridge, ZodBody} from '@ex-operato/api-kit';

@Controller('bridge')
export class BridgeController {
  constructor(
    private bridge: BridgeService,
    private bridges: KitBridgeService,
  ) {}

  @BridgeAuth()
  @Post('sync')
  @HttpCode(200)
  async sync(@CurrentBridge() b: BridgeRecord, @ZodBody(BridgeSyncInput) body: BridgeSyncInput, @Res({passthrough: true}) res: Response) {
    await this.bridges.checkIn(b.id, body);
    await this.bridges.stampAgentVersion(res);
    return this.bridge.sync(b.userId, body);
  }
}
