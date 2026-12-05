import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe('ALTER TABLE "bridges" ADD COLUMN "version" integer;');
}

export async function down(sql: Sql) {
  await sql.unsafe('ALTER TABLE "bridges" DROP COLUMN "version";');
}
