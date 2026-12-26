import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    ALTER TYPE "public"."log_type" ADD VALUE 'attempted' BEFORE 'feeding';
    ALTER TABLE "snake_logs" ADD COLUMN "reminded_at" timestamp with time zone;
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe(`
    DELETE FROM "snake_logs" WHERE "type" = 'attempted';
    ALTER TABLE "snake_logs" DROP COLUMN "reminded_at";
    ALTER TYPE "public"."log_type" RENAME TO "log_type_old";
    CREATE TYPE "public"."log_type" AS ENUM('feeding', 'refused', 'shed', 'poop', 'urates', 'water', 'weight', 'cleaning', 'note');
    ALTER TABLE "snake_logs" ALTER COLUMN "type" TYPE "public"."log_type" USING "type"::text::"public"."log_type";
    DROP TYPE "public"."log_type_old";
  `);
}
