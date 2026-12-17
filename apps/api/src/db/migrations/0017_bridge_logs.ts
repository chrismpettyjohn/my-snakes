import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    CREATE TABLE "bridge_logs" (
      "id" bigserial PRIMARY KEY NOT NULL,
      "bridge_id" uuid NOT NULL REFERENCES "bridges"("id") ON DELETE CASCADE,
      "at" timestamp with time zone NOT NULL,
      "message" text NOT NULL
    );
    CREATE INDEX "bridge_logs_bridge_id_idx" ON "bridge_logs" ("bridge_id", "id");
  `);
}

export async function down(sql: Sql) {
  await sql.unsafe('DROP TABLE "bridge_logs";');
}
