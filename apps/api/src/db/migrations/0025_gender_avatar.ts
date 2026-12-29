import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    CREATE TYPE "public"."gender" AS ENUM('male', 'female');
    ALTER TABLE "snakes" RENAME COLUMN "sex" TO "gender";
    ALTER TABLE "snakes"
      ALTER COLUMN "gender" DROP DEFAULT,
      ALTER COLUMN "gender" DROP NOT NULL,
      ALTER COLUMN "gender" TYPE "public"."gender" USING nullif("gender"::text, 'unknown')::"public"."gender",
      ADD COLUMN "avatar" text;
    DROP TYPE "public"."sex";
    UPDATE "snakes" SET "avatar" = 'mojave'
      WHERE lower("species") IN ('ball python', 'python regius') AND lower("morph") = 'mojave';
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe(`
    CREATE TYPE "public"."sex" AS ENUM('male', 'female', 'unknown');
    ALTER TABLE "snakes" DROP COLUMN "avatar";
    ALTER TABLE "snakes" RENAME COLUMN "gender" TO "sex";
    ALTER TABLE "snakes"
      ALTER COLUMN "sex" TYPE "public"."sex" USING coalesce("sex"::text, 'unknown')::"public"."sex",
      ALTER COLUMN "sex" SET DEFAULT 'unknown',
      ALTER COLUMN "sex" SET NOT NULL;
    DROP TYPE "public"."gender";
  `);
}
