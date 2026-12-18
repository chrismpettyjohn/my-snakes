import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    ALTER TABLE "devices" ADD COLUMN "power_resets" integer;
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe(`
    ALTER TABLE "devices" DROP COLUMN "power_resets";
  `);
}
