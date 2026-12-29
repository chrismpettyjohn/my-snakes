import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe('ALTER TABLE "devices" ADD COLUMN "channel_errors" jsonb;');
}

export async function down(sql: Sql) {
  await sql.unsafe('ALTER TABLE "devices" DROP COLUMN "channel_errors";');
}
