import {snakeLogs} from '../db/schema';
import {DB, type Db} from '../db/db.module';
import {Inject, Injectable} from '@nestjs/common';
import {and, desc, eq, gte, lt} from 'drizzle-orm';
import type {CreateLogInput, LogRangeQuery} from '@snake/shared';

const MAX_LOGS = 200;

@Injectable()
export class LogService {
  constructor(@Inject(DB) private db: Db) {}

  forSnake(snakeId: string, range: LogRangeQuery = {}) {
    return this.db
      .select()
      .from(snakeLogs)
      .where(
        and(
          eq(snakeLogs.snakeId, snakeId),
          range.from ? gte(snakeLogs.at, new Date(range.from)) : undefined,
          range.to ? lt(snakeLogs.at, new Date(range.to)) : undefined,
        ),
      )
      .orderBy(desc(snakeLogs.at))
      .limit(MAX_LOGS);
  }

  async add(snakeId: string, userId: string, input: CreateLogInput) {
    const [row] = await this.db
      .insert(snakeLogs)
      .values({
        snakeId,
        userId,
        type: input.type,
        value: input.value,
        notes: input.notes,
        at: input.at ? new Date(input.at) : undefined,
      })
      .returning();
    return row!;
  }

  async remove(snakeId: string, id: string) {
    await this.db.delete(snakeLogs).where(and(eq(snakeLogs.id, id), eq(snakeLogs.snakeId, snakeId)));
  }
}
