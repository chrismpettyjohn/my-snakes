import {sql} from 'drizzle-orm';
import type {Db} from './db.module';

const RETENTION_DAYS = 14;
const REFRESH_DAYS = RETENTION_DAYS - 1;

export async function setupTimescale(db: Db) {
  const [view] = await db.execute<{exists: boolean}>(sql`select to_regclass('readings_5m') is not null as exists`);
  const steps = [
    sql`create extension if not exists timescaledb`,
    sql`select create_hypertable('readings', by_range('at', interval '1 day'), if_not_exists => true, migrate_data => true)`,
    sql`alter table readings set (timescaledb.compress, timescaledb.compress_segmentby = 'device_id, channel, metric', timescaledb.compress_orderby = 'at desc')`,
    sql`select add_compression_policy('readings', interval '2 days', if_not_exists => true)`,
    sql`create materialized view if not exists readings_5m with (timescaledb.continuous) as
          select device_id, channel, metric, time_bucket(interval '5 minutes', at) as bucket,
                 avg(value) as avg, min(value) as min, max(value) as max
          from readings group by device_id, channel, metric, bucket
          with no data`,
    sql`select add_continuous_aggregate_policy('readings_5m', start_offset => interval '3 days',
          end_offset => interval '5 minutes', schedule_interval => interval '5 minutes', if_not_exists => true)`,
    sql`create index if not exists readings_5m_device_bucket_idx on readings_5m (device_id, bucket desc)`,
  ];
  for (const s of steps) await db.execute(s);

  await db.execute(sql`select remove_retention_policy('readings', if_exists => true)`);
  await db.execute(sql.raw(`select add_retention_policy('readings', interval '${RETENTION_DAYS} days')`));
  const start = view?.exists ? `now() - interval '${REFRESH_DAYS} days'` : 'null';
  await db.execute(sql.raw(`call refresh_continuous_aggregate('readings_5m', ${start}, now() - interval '5 minutes')`));
}
