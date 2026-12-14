import type {Sql} from '../migrate';

export async function up(sql: Sql) {
  await sql.unsafe(`
    UPDATE "raw_uploads"
      SET "headers" = "headers" - ARRAY['x-api-key', 'apikey', 'api-key', 'authorization']
      WHERE jsonb_typeof("headers") = 'object';
    DO $$
    DECLARE w record;
    BEGIN
      FOR w IN SELECT "device_id", "api_key" FROM "webhooks" LOOP
        UPDATE "raw_uploads"
          SET "body" = replace("body", w.api_key, '[redacted]'),
              "headers" = replace("headers"::text, w.api_key, '[redacted]')::jsonb
          WHERE "device_id" = w.device_id
            AND (strpos("body", w.api_key) > 0 OR strpos(coalesce("headers"::text, ''), w.api_key) > 0);
      END LOOP;
    END $$;
  `);
}

export async function down() {}
