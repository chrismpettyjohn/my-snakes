import {BridgeService} from './bridge.service';
import {LiveService} from '../common/live.service';
import {BridgeBrokerService} from '@ex-operato/api-kit';
import {Injectable, type OnModuleInit} from '@nestjs/common';
import {
  BRIDGE_FAILED,
  BRIDGE_HERPSTATS,
  BRIDGE_LOGS,
  BRIDGE_POLLED,
  BRIDGE_SCANNED,
  BRIDGE_STATUS,
  BridgeFailedInput,
  BridgeHerpstatsInput,
  BridgeLogsInput,
  BridgePolledInput,
  BridgeScannedInput,
  BridgeStatusInput,
} from '@snake/shared';

@Injectable()
export class BridgeLink implements OnModuleInit {
  constructor(
    private broker: BridgeBrokerService,
    private bridge: BridgeService,
    private live: LiveService,
  ) {}

  onModuleInit() {
    this.broker.handle(BRIDGE_HERPSTATS, BridgeHerpstatsInput, async (b, input) => {
      await this.broker.send(b.id, BRIDGE_HERPSTATS, await this.bridge.herpstats(b.userId, input));
    });
    this.broker.handle(BRIDGE_STATUS, BridgeStatusInput, async (b, input) => {
      await this.bridge.status(b.userId, input);
    });
    this.broker.handle(BRIDGE_FAILED, BridgeFailedInput, async (b, input) => {
      await this.bridge.failed(b.userId, input);
    });
    this.broker.handle(BRIDGE_SCANNED, BridgeScannedInput, async (b, input) => {
      await this.bridge.scanned(b.userId, b.hostname, input);
    });
    this.broker.handle(BRIDGE_POLLED, BridgePolledInput, async (b, input) => {
      await this.bridge.polled(b.userId, input);
    });
    this.broker.handle(BRIDGE_LOGS, BridgeLogsInput, async (b, input) => {
      await this.bridge.appendLogs(b.id, b.userId, input);
    });
    this.broker.onReady(b => this.live.devicesChanged(b.userId));
    this.broker.onDisconnect(b => this.live.devicesChanged(b.userId));
  }
}
