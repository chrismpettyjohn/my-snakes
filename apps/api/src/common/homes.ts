import {and, eq} from 'drizzle-orm';
import type {Db} from '../db/db.module';
import {homeMembers} from '../db/schema';

export const memberHomes = (db: Db, userId: string) => db.select({id: homeMembers.homeId}).from(homeMembers).where(eq(homeMembers.userId, userId));

export const ownedHomes = (db: Db, userId: string) =>
  db
    .select({id: homeMembers.homeId})
    .from(homeMembers)
    .where(and(eq(homeMembers.userId, userId), eq(homeMembers.role, 'owner')));
