import {DB, type Db} from '../db/db.module';
import {snakeLogs, snakes} from '../db/schema';
import {AttemptService} from './attempt.service';
import {Inject, Injectable} from '@nestjs/common';
import type {CreateLogInput, LogRangeQuery, SnakeLog} from '@snake/shared';
import {and, desc, eq, getTableColumns, gte, lt, type SQL} from 'drizzle-orm';

const MAX_LOGS = 200;
const MAX_HOME_LOGS = 1000;
const BACKDATE_MS = 24 * 60 * 60_000;
const RESOLVE_WITHIN_MS = 3 * 24 * 60 * 60_000;

type LogRow = typeof snakeLogs.$inferSelect;

const toLog = (l: LogRow): SnakeLog => ({
  id: l.id,
  snakeId: l.snakeId,
  type: l.type,
  at: l.at.toISOString(),
  value: l.value,
  notes: l.notes,
});

@Injectable()
export class LogService {
  constructor(
    @Inject(DB) private db: Db,
    private attempt: AttemptService,
  ) {}

  async forSnake(snakeId: string, range: LogRangeQuery): Promise<SnakeLog[]> {
    const rows = await this.db
      .select()
      .from(snakeLogs)
      .where(and(eq(snakeLogs.snakeId, snakeId), inRange(range)))
      .orderBy(desc(snakeLogs.at))
      .limit(MAX_LOGS);
    return rows.map(toLog);
  }

  async forHome(homeId: string, range: LogRangeQuery): Promise<SnakeLog[]> {
    const rows = await this.db
      .select(getTableColumns(snakeLogs))
      .from(snakeLogs)
      .innerJoin(snakes, eq(snakes.id, snakeLogs.snakeId))
      .where(and(eq(snakes.homeId, homeId), inRange(range)))
      .orderBy(desc(snakeLogs.at))
      .limit(MAX_HOME_LOGS);
    return rows.map(toLog);
  }

  async add(snakeId: string, userId: string, input: CreateLogInput): Promise<SnakeLog> {
    const resolved = await this.resolveAttempt(snakeId, input);
    if (resolved) return toLog(resolved);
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
    return toLog(row!);
  }

  private async resolveAttempt(snakeId: string, input: CreateLogInput) {
    if (input.type !== 'ate' && input.type !== 'refused') return;
    const open = await this.attempt.openFor(snakeId);
    if (!open) return;
    if ((input.at ? Date.parse(input.at) : Date.now()) - open.at.getTime() > RESOLVE_WITHIN_MS) return;
    const at = input.at ? new Date(input.at) : open.at;
    if (at.getTime() < open.at.getTime() - BACKDATE_MS) return;
    const [row] = await this.db
      .update(snakeLogs)
      .set({type: input.type, at, value: input.value, notes: input.notes ?? open.notes})
      .where(and(eq(snakeLogs.id, open.id), eq(snakeLogs.type, 'offered')))
      .returning();
    if (row) return row;
    const [answered] = await this.db
      .select()
      .from(snakeLogs)
      .where(and(eq(snakeLogs.id, open.id), eq(snakeLogs.type, input.type)));
    return answered;
  }

  async remove(snakeId: string, id: string) {
    await this.db.delete(snakeLogs).where(and(eq(snakeLogs.id, id), eq(snakeLogs.snakeId, snakeId)));
  }
}

const inRange = (range: LogRangeQuery): SQL | undefined =>
  and(range.from ? gte(snakeLogs.at, new Date(range.from)) : undefined, range.to ? lt(snakeLogs.at, new Date(range.to)) : undefined);
