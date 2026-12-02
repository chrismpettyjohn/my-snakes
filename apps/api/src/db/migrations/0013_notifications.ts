import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    CREATE TABLE "notifications" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "title" text NOT NULL,
      "body" text NOT NULL,
      "url" text,
      "read_at" timestamp with time zone,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL
    );
    CREATE INDEX "notifications_user_created_idx" ON "notifications" ("user_id", "created_at");
    CREATE TABLE "notification_deliveries" (
      "notification_id" uuid NOT NULL REFERENCES "notifications"("id") ON DELETE CASCADE,
      "provider" text NOT NULL,
      "ref" text NOT NULL,
      PRIMARY KEY ("notification_id", "provider")
    );
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe(`
    DROP TABLE "notification_deliveries";
    DROP TABLE "notifications";
  `);
}
