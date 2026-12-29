import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    ALTER TYPE "public"."log_type" RENAME VALUE 'attempted' TO 'offered';
    ALTER TYPE "public"."log_type" RENAME VALUE 'feeding' TO 'ate';
    UPDATE "notifications"
      SET "body" = regexp_replace("body", '^You attempted to feed (.*)[.] Mark (it|each one) as Ate or Rejected[.]$', 'You offered food to \\1. Did they eat or refuse?')
      WHERE "body" ~ '^You attempted to feed .*[.] Mark (it|each one) as Ate or Rejected[.]$';
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe(`
    ALTER TYPE "public"."log_type" RENAME VALUE 'offered' TO 'attempted';
    ALTER TYPE "public"."log_type" RENAME VALUE 'ate' TO 'feeding';
    UPDATE "notifications"
      SET "body" = regexp_replace(
        "body",
        '^You offered food to (.*)[.] Did they eat or refuse[?]$',
        CASE WHEN "body" ~ '^You offered food to [0-9]+ snakes: '
          THEN 'You attempted to feed \\1. Mark each one as Ate or Rejected.'
          ELSE 'You attempted to feed \\1. Mark it as Ate or Rejected.'
        END
      )
      WHERE "body" ~ '^You offered food to .*[.] Did they eat or refuse[?]$';
  `);
}
