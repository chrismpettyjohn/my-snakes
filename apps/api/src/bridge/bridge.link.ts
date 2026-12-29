import {BridgeService} from './bridge.service';
import {LiveService} from '../common/live.service';
import {Injectable, Logger, type OnApplicationShutdown, type OnModuleInit} from '@nestjs/common';
import {BridgeBrokerService, BridgeService as KitBridgeService, errorMessage, NotificationService, type BridgeRecord} from '@ex-operato/api-kit';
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

const OFFLINE_AFTER_MS = 5 * 60_000;

@Injectable()
export class BridgeLink implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger('BridgeLink');
  private readonly offline = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(
    private broker: BridgeBrokerService,
    private bridge: BridgeService,
    private bridges: KitBridgeService,
    private live: LiveService,
    private notifications: NotificationService,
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
    this.broker.onReady(b => {
      this.clearOffline(b.id);
      this.live.devicesChanged(b.userId);
    });
    this.broker.onDisconnect(b => {
      this.watchOffline(b);
      this.live.devicesChanged(b.userId);
    });
  }

  onApplicationShutdown() {
    for (const id of [...this.offline.keys()]) this.clearOffline(id);
  }

  private clearOffline(bridgeId: string) {
    clearTimeout(this.offline.get(bridgeId));
    this.offline.delete(bridgeId);
  }

  private watchOffline(b: BridgeRecord) {
    this.clearOffline(b.id);
    const timer = setTimeout(() => {
      this.offline.delete(b.id);
      void this.notifyOffline(b).catch(e => this.log.warn(`offline notice for bridge ${b.id} failed: ${errorMessage(e)}`));
    }, OFFLINE_AFTER_MS);
    timer.unref?.();
    this.offline.set(b.id, timer);
  }

  private async notifyOffline(b: BridgeRecord) {
    if (this.broker.isConnected(b.id)) return;
    if (!(await this.bridges.list(b.userId)).some(x => x.id === b.id)) return;
    this.live.devicesChanged(b.userId);
    const name = b.hostname ?? 'Your bridge';
    await this.notifications.notify(b.userId, {
      title: `${name} is offline`,
      body: `${name} has been disconnected for 5 minutes, so your Herpstats aren't syncing. Check that the computer running it is on and connected to the internet.`,
      url: '/settings',
    });
  }
}
