import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    ALTER TABLE "users" ADD COLUMN "discord_app_installed" boolean DEFAULT false NOT NULL;
    ALTER TABLE "users" ADD COLUMN "discord_dm_enabled" boolean DEFAULT true NOT NULL;
    ALTER TABLE "users" ADD COLUMN "discord_dm_blocked" boolean DEFAULT false NOT NULL;
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe(`
    ALTER TABLE "users" DROP COLUMN "discord_app_installed";
    ALTER TABLE "users" DROP COLUMN "discord_dm_enabled";
    ALTER TABLE "users" DROP COLUMN "discord_dm_blocked";
  `);
}
