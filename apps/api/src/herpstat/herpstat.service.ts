import {desc, eq} from 'drizzle-orm';
import {rawUploads} from '../db/schema';
import {DB, type Db} from '../db/db.module';
import type {RawUpload} from '@snake/shared';
import {Inject, Injectable} from '@nestjs/common';

const RECENT_RAW_UPLOADS = 20;

@Injectable()
export class HerpstatService {
  constructor(@Inject(DB) private db: Db) {}

  async rawUploads(deviceId: string): Promise<RawUpload[]> {
    const rows = await this.db
      .select()
      .from(rawUploads)
      .where(eq(rawUploads.deviceId, deviceId))
      .orderBy(desc(rawUploads.receivedAt))
      .limit(RECENT_RAW_UPLOADS);
    return rows.map(r => ({...r, receivedAt: r.receivedAt.toISOString()}));
  }
}
