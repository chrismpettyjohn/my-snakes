import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe('ALTER TABLE "devices" ADD COLUMN "sync_paused_at" timestamp with time zone;');
}

export async function down(sql: Sql) {
  await sql.unsafe('ALTER TABLE "devices" DROP COLUMN "sync_paused_at";');
}
