import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe('ALTER TABLE "devices" ADD COLUMN "host" text;');
}

export async function down(sql: Sql) {
  await sql.unsafe('ALTER TABLE "devices" DROP COLUMN "host";');
}
