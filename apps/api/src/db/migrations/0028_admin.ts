import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    ALTER TABLE "users" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;
    ALTER TABLE "users" ADD COLUMN "disabled_at" timestamp with time zone;

    CREATE TABLE "admin_logins" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "admin_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
      "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "expires_at" timestamp with time zone NOT NULL,
      "ended_at" timestamp with time zone
    );
    CREATE INDEX "admin_logins_user_idx" ON "admin_logins" ("user_id", "created_at");

    CREATE TABLE "job_runs" (
      "id" bigserial PRIMARY KEY NOT NULL,
      "job" text NOT NULL,
      "trigger" text NOT NULL,
      "status" text NOT NULL,
      "started_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
      "started_at" timestamp with time zone DEFAULT now() NOT NULL,
      "finished_at" timestamp with time zone,
      "summary" jsonb DEFAULT '{}' NOT NULL,
      "events" jsonb DEFAULT '[]' NOT NULL,
      "error" text
    );
    CREATE INDEX "job_runs_job_idx" ON "job_runs" ("job", "id" DESC);
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe(`
    DROP TABLE "job_runs";
    DROP TABLE "admin_logins";
    ALTER TABLE "users" DROP COLUMN "disabled_at";
    ALTER TABLE "users" DROP COLUMN "is_admin";
  `);
}
