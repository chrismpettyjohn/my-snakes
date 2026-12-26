import {snakeLogs} from '../db/schema';
import {alias} from 'drizzle-orm/pg-core';
import {DB, type Db} from '../db/db.module';
import {Inject, Injectable} from '@nestjs/common';
import {and, eq, gt, gte, inArray, notExists, or} from 'drizzle-orm';

@Injectable()
export class AttemptService {
  constructor(@Inject(DB) private db: Db) {}

  async openFor(snakeId: string) {
    const [row] = await this.db
      .select({id: snakeLogs.id, at: snakeLogs.at, notes: snakeLogs.notes})
      .from(snakeLogs)
      .where(and(eq(snakeLogs.snakeId, snakeId), this.isOpen()))
      .limit(1);
    return row;
  }

  private isOpen() {
    const later = alias(snakeLogs, 'later');
    return and(
      eq(snakeLogs.type, 'attempted'),
      notExists(
        this.db
          .select({id: later.id})
          .from(later)
          .where(
            and(
              eq(later.snakeId, snakeLogs.snakeId),
              or(
                and(inArray(later.type, ['feeding', 'refused']), gte(later.at, snakeLogs.at)),
                and(eq(later.type, 'attempted'), or(gt(later.at, snakeLogs.at), and(eq(later.at, snakeLogs.at), gt(later.id, snakeLogs.id)))),
              ),
            ),
          ),
      ),
    );
  }
}
