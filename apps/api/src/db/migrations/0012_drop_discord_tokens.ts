import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    ALTER TABLE "users" DROP COLUMN "discord_access_token_enc";
    ALTER TABLE "users" DROP COLUMN "discord_refresh_token_enc";
    ALTER TABLE "users" DROP COLUMN "discord_token_expires_at";
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe(`
    ALTER TABLE "users" ADD COLUMN "discord_access_token_enc" text;
    ALTER TABLE "users" ADD COLUMN "discord_refresh_token_enc" text;
    ALTER TABLE "users" ADD COLUMN "discord_token_expires_at" timestamp with time zone;
  `);
}
