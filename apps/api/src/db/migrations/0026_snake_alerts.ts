import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    CREATE TABLE "snake_alerts" (
      "snake_id" uuid NOT NULL REFERENCES "snakes"("id") ON DELETE CASCADE,
      "key" text NOT NULL,
      "since" timestamp with time zone NOT NULL,
      "seen_at" timestamp with time zone NOT NULL,
      "notified_at" timestamp with time zone,
      PRIMARY KEY ("snake_id", "key")
    );
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe('DROP TABLE "snake_alerts";');
}
