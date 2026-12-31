import {env} from '../config';
import postgres from 'postgres';
import * as schema from './schema';
import {migrator} from './migrate';
import {setupTimescale} from './timescale';
import {drizzle} from 'drizzle-orm/postgres-js';
import {runMigrationCli} from '@ex-operato/api-kit';

async function afterUp() {
  const client = postgres(env.databaseUrl, {max: 1, onnotice: () => {}});
  await setupTimescale(drizzle(client, {schema}));
  await client.end();
}

await runMigrationCli(migrator, undefined, {afterUp});
