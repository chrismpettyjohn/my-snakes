import {DB, type Db} from '../db/db.module';
import {snakeLogs, snakes} from '../db/schema';
import {Inject, Injectable} from '@nestjs/common';
import type {CreateLogInput, LogRangeQuery} from '@snake/shared';
import {and, desc, eq, getTableColumns, gte, lt, type SQL} from 'drizzle-orm';

const MAX_LOGS = 200;
const MAX_HOME_LOGS = 1000;

@Injectable()
export class LogService {
  constructor(@Inject(DB) private db: Db) {}

  forSnake(snakeId: string, range: LogRangeQuery = {}) {
    return this.db
      .select()
      .from(snakeLogs)
      .where(and(eq(snakeLogs.snakeId, snakeId), inRange(range)))
      .orderBy(desc(snakeLogs.at))
      .limit(MAX_LOGS);
  }

  forHome(homeId: string, range: LogRangeQuery = {}) {
    return this.db
      .select(getTableColumns(snakeLogs))
      .from(snakeLogs)
      .innerJoin(snakes, eq(snakes.id, snakeLogs.snakeId))
      .where(and(eq(snakes.homeId, homeId), inRange(range)))
      .orderBy(desc(snakeLogs.at))
      .limit(MAX_HOME_LOGS);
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

const inRange = (range: LogRangeQuery): SQL | undefined =>
  and(range.from ? gte(snakeLogs.at, new Date(range.from)) : undefined, range.to ? lt(snakeLogs.at, new Date(range.to)) : undefined);
