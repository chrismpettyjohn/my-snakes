import {readings} from '../db/schema';
import type {ReadingInput} from '@snake/shared';
import {Inject, Injectable} from '@nestjs/common';
import {DB, type Db, type Tx} from '../db/db.module';
import {and, desc, gt, inArray, sql} from 'drizzle-orm';

const since = (hours: number) => sql`now() - make_interval(hours => ${hours})`;

@Injectable()
export class ReadingService {
  constructor(@Inject(DB) private db: Db) {}

  async record(deviceId: string, rows: ReadingInput[], at: Date, tx: Db | Tx = this.db) {
    if (rows.length) await tx.insert(readings).values(rows.map(r => ({...r, deviceId, at})));
  }

  latest(deviceIds: string[], hours = 24) {
    if (!deviceIds.length) return Promise.resolve([]);
    return this.db
      .selectDistinctOn([readings.deviceId, readings.channel, readings.metric])
      .from(readings)
      .where(and(inArray(readings.deviceId, deviceIds), gt(readings.at, since(hours))))
      .orderBy(readings.deviceId, readings.channel, readings.metric, desc(readings.at));
  }

  channelsSeen(deviceIds: string[], hours = 24 * 7) {
    if (!deviceIds.length) return Promise.resolve([]);
    return this.db
      .selectDistinct({deviceId: readings.deviceId, channel: readings.channel})
      .from(readings)
      .where(and(inArray(readings.deviceId, deviceIds), gt(readings.at, since(hours))));
  }
}
