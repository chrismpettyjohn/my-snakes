import {devices} from '../db/schema';
import type {Tx} from '../db/db.module';
import {and, eq, isNull, lt, or, gt} from 'drizzle-orm';
import {ReadingService} from '../reading/reading.service';
import {parseHerpstatUpload} from '../herpstat/herpstat-parser';
import {Webhook, type WebhookDelivery, type WebhookProvider} from './provider';

@Webhook('herpstat')
export class HerpstatWebhookProvider implements WebhookProvider {
  readonly deviceKind = 'herpstat';

  constructor(private reading: ReadingService) {}

  async receive({device, body, contentType, receivedAt, tx}: WebhookDelivery) {
    const parsed = parseHerpstatUpload(body, contentType);
    await this.reading.record(device.id, parsed.readings, receivedAt, tx);
    await tx
      .update(devices)
      .set({
        externalId: device.externalId ?? parsed.mac ?? null,
        model: device.model ?? parsed.model ?? null,
        firmware: parsed.firmware ?? device.firmware,
        channelLabels: parsed.channelLabels ?? device.channelLabels,
        channelErrors: parsed.channelErrors ?? device.channelErrors,
      })
      .where(eq(devices.id, device.id));
    return {readings: parsed.readings.length, rebooted: parsed.powerResets != null && (await this.trackResets(tx, device.id, parsed.powerResets))};
  }

  private async trackResets(tx: Tx, deviceId: string, count: number) {
    const bumped = await tx
      .update(devices)
      .set({powerResets: count})
      .where(and(eq(devices.id, deviceId), lt(devices.powerResets, count)))
      .returning({id: devices.id});
    if (bumped.length) return true;
    await tx
      .update(devices)
      .set({powerResets: count})
      .where(and(eq(devices.id, deviceId), or(isNull(devices.powerResets), gt(devices.powerResets, count))));
    return false;
  }
}
