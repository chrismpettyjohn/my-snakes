import {env} from '../config';
import postgres from 'postgres';
import * as schema from './schema';
import {migrator} from './migrate';
import {setupTimescale} from './timescale';
import {drizzle} from 'drizzle-orm/postgres-js';

for (const name of await migrator.up()) console.log(`migrated ${name}`);
const client = postgres(env.databaseUrl, {max: 1, onnotice: () => {}});
await setupTimescale(drizzle(client, {schema}));
await client.end();
console.log('Migrations applied');
