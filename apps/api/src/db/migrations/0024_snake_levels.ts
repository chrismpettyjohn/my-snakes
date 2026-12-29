import type {Sql} from '../migrate';

const LEVELS = ['bask_day_f', 'bask_night_f', 'rhp_day_f', 'rhp_night_f', 'low_alarm_f', 'high_alarm_f'];
const PRESETS = [
  {names: ['ball python', 'python regius'], min_temp_f: 75, max_temp_f: 90, min_humidity: 50, max_humidity: 95},
  {names: ['california king', 'lampropeltis californiae'], min_temp_f: 70, max_temp_f: 86, min_humidity: 30, max_humidity: 60},
  {names: ['mexican black king', 'lampropeltis getula nigrita'], min_temp_f: 70, max_temp_f: 86, min_humidity: 40, max_humidity: 65},
  {names: ['pueblan milk', 'lampropeltis triangulum campbelli'], min_temp_f: 68, max_temp_f: 85, min_humidity: 40, max_humidity: 65},
  {names: ['hognose', 'heterodon nasicus'], min_temp_f: 70, max_temp_f: 88, min_humidity: 30, max_humidity: 60},
];

export async function up(sql: Sql) {
  await sql.unsafe(
    `ALTER TABLE "snakes" ${LEVELS.map(c => `ADD COLUMN "${c}" double precision`).join(', ')}, ADD COLUMN "off_levels" text[] NOT NULL DEFAULT '{}'`,
  );
  for (const p of PRESETS) {
    await sql`
      UPDATE "snakes" SET
        "off_levels" = array_remove(ARRAY[
          CASE WHEN "min_temp_f" IS NULL THEN 'minTempF' END,
          CASE WHEN "max_temp_f" IS NULL THEN 'maxTempF' END,
          CASE WHEN "min_humidity" IS NULL THEN 'minHumidity' END,
          CASE WHEN "max_humidity" IS NULL THEN 'maxHumidity' END
        ], NULL),
        "min_temp_f" = nullif("min_temp_f", ${p.min_temp_f}),
        "max_temp_f" = nullif("max_temp_f", ${p.max_temp_f}),
        "min_humidity" = nullif("min_humidity", ${p.min_humidity}),
        "max_humidity" = nullif("max_humidity", ${p.max_humidity})
      WHERE lower("species") = ANY(${p.names})`;
  }
}

export async function down(sql: Sql) {
  for (const p of PRESETS) {
    await sql`
      UPDATE "snakes" SET
        "min_temp_f" = CASE WHEN 'minTempF' = ANY("off_levels") THEN NULL ELSE coalesce("min_temp_f", ${p.min_temp_f}) END,
        "max_temp_f" = CASE WHEN 'maxTempF' = ANY("off_levels") THEN NULL ELSE coalesce("max_temp_f", ${p.max_temp_f}) END,
        "min_humidity" = CASE WHEN 'minHumidity' = ANY("off_levels") THEN NULL ELSE coalesce("min_humidity", ${p.min_humidity}) END,
        "max_humidity" = CASE WHEN 'maxHumidity' = ANY("off_levels") THEN NULL ELSE coalesce("max_humidity", ${p.max_humidity}) END
      WHERE lower("species") = ANY(${p.names})`;
  }
  await sql.unsafe(`ALTER TABLE "snakes" ${[...LEVELS, 'off_levels'].map(c => `DROP COLUMN "${c}"`).join(', ')}`);
}
