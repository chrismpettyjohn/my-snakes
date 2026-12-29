import {env} from '../config';
import postgres from 'postgres';
import {homedir} from 'node:os';
import {existsSync} from 'node:fs';
import {connect, createServer, type AddressInfo} from 'node:net';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const BATCH = 5_000;
const REFRESH_DAYS = 12;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set in apps/api/.env`);
  return value;
}

function identityFile(): string {
  const path = required('SYNC_SSH_KEY').replace(/^~(?=\/)/, homedir());
  if (!existsSync(path)) throw new Error(`SYNC_SSH_KEY not found: ${path}`);
  const privateKey = path.replace(/\.pub$/, '');
  return existsSync(privateKey) ? privateKey : path;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const {port} = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

function canConnect(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const socket = connect(port, '127.0.0.1');
    socket.once('connect', () => resolve(true)).once('error', () => resolve(false));
    socket.once('connect', () => socket.destroy());
  });
}

async function openTunnel(port: number) {
  const options = [
    'ExitOnForwardFailure=yes',
    'IdentitiesOnly=yes',
    'ConnectTimeout=15',
    'ServerAliveInterval=15',
    'ControlMaster=no',
    'ControlPath=none',
  ];
  const ssh = Bun.spawn(
    [
      'ssh',
      '-N',
      ...options.flatMap(o => ['-o', o]),
      ...['-i', identityFile()],
      ...['-p', process.env.SYNC_SSH_PORT || '22'],
      ...['-L', `127.0.0.1:${port}:${prod.host}:${prod.port}`],
      `${required('SYNC_SSH_USER')}@${required('SYNC_SSH_HOST')}`,
    ],
    {stdio: ['inherit', 'inherit', 'inherit']},
  );
  while (!(await canConnect(port))) {
    if (ssh.exitCode !== null || ssh.signalCode !== null) throw new Error('Could not open the SSH tunnel');
    await Bun.sleep(200);
  }
  return ssh;
}

type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;

async function columnsOf(sql: Db, table: string): Promise<string[]> {
  const rows = await sql<{name: string}[]>`
    select column_name as name from information_schema.columns
    where table_schema = 'public' and table_name = ${table} order by ordinal_position`;
  return rows.map(r => r.name);
}

async function insertJson(to: Db, table: string, columns: string[], json: string, into = to`${to(table)}`) {
  await to`insert into ${into} (${to(columns)}) select ${to(columns)} from json_populate_recordset(null::${to(table)}, ${json}::text::json)`;
}

async function readRows(from: Db, table: string, columns: string[], where: postgres.Fragment): Promise<Row[]> {
  const rows = await from<{row: string}[]>`select row_to_json(t)::text as row from (select ${from(columns)} from ${from(table)} where ${where}) t`;
  return rows.map(r => JSON.parse(r.row) as Row);
}

async function sharedColumns(from: Db, to: Db, table: string): Promise<string[]> {
  const [theirs, ours] = await Promise.all([columnsOf(from, table), columnsOf(to, table)]);
  return ours.filter(c => theirs.includes(c));
}

async function copyRows(from: Db, to: Db, table: string, where: postgres.Fragment, change: (row: Row) => Row = row => row) {
  const columns = await sharedColumns(from, to, table);
  const rows = await readRows(from, table, columns, where);
  await insertJson(to, table, columns, JSON.stringify(rows.map(change)));
  console.log(`  ${table}: ${rows.length}`);
}

async function copyLarge(from: Db, to: Db, table: string, where: postgres.Fragment, into?: postgres.Fragment) {
  const columns = await sharedColumns(from, to, table);
  let count = 0;
  const batches = from<{row: string}[]>`
    select row_to_json(t)::text as row from (select ${from(columns)} from ${from(table)} where ${where}) t`.cursor(BATCH);
  for await (const batch of batches) {
    await insertJson(to, table, columns, `[${batch.map(r => r.row).join(',')}]`, into);
    count += batch.length;
  }
  console.log(`  ${table}: ${count}`);
}

async function userId(sql: Db, where: string): Promise<string> {
  const rows = await sql<{id: string}[]>`select id from users where lower(email) = lower(${email})`;
  if (rows.length !== 1) throw new Error(`SYNC_TARGET_USER ${email} has no account ${where}`);
  return rows[0]!.id;
}

const ids = (rows: {id: string}[]) => rows.map(r => r.id);

async function replaceUserData(from: Db, to: Db) {
  const [remoteUser, localUser] = await Promise.all([userId(from, 'on prod'), userId(to, 'locally: sign up first')]);

  const homes = ids(await from`select home_id as id from home_members where user_id = ${remoteUser}`);
  const snakes = ids(await from`select id from snakes where home_id = any(${homes}::uuid[])`);
  const devices = ids(
    await from`
      select id from devices where owner_id = ${remoteUser}
      union select device_id from snake_sensors where snake_id = any(${snakes}::uuid[])`,
  );

  const [aggregate] = await to<{schema: string; name: string}[]>`
    select materialization_hypertable_schema as schema, materialization_hypertable_name as name
    from timescaledb_information.continuous_aggregates where view_name = 'readings_5m'`;
  if (!aggregate) throw new Error('The local database is not set up. Run: bun run db:migrate');
  const history = to`${to(aggregate.schema)}.${to(aggregate.name)}`;

  const webhooks = await to<{row: string; kind: string; external_id: string}[]>`
    select row_to_json(w)::text as row, d.kind, d.external_id from webhooks w
    join devices d on d.id = w.device_id where w.user_id = ${localUser} and d.external_id is not null`;

  await to`set local timescaledb.max_tuples_decompressed_per_dml_transaction = 0`;
  const oldDevices = ids(await to`select id from devices where owner_id = ${localUser} or id = any(${devices}::uuid[])`);
  await to`delete from readings where device_id = any(${oldDevices}::uuid[])`;
  await to`delete from ${history} where device_id = any(${oldDevices}::uuid[])`;
  await to`delete from devices where id = any(${oldDevices}::uuid[])`;
  await to`
    delete from homes h where h.id = any(${homes}::uuid[]) or (
      exists (select 1 from home_members m where m.home_id = h.id and m.user_id = ${localUser})
      and not exists (select 1 from home_members m where m.home_id = h.id and m.user_id <> ${localUser}))`;

  await copyRows(from, to, 'homes', from`id = any(${homes}::uuid[])`);
  await copyRows(from, to, 'home_members', from`user_id = ${remoteUser}`, row => ({...row, user_id: localUser}));
  await copyRows(from, to, 'snakes', from`id = any(${snakes}::uuid[])`);
  await copyRows(from, to, 'devices', from`id = any(${devices}::uuid[])`, row =>
    row.owner_id === remoteUser ? {...row, owner_id: localUser} : {...row, owner_id: localUser, external_id: null},
  );
  await copyRows(from, to, 'snake_sensors', from`snake_id = any(${snakes}::uuid[])`);
  await copyRows(from, to, 'snake_logs', from`snake_id = any(${snakes}::uuid[])`, row => ({
    ...row,
    user_id: row.user_id === remoteUser ? localUser : null,
  }));
  await copyRows(from, to, 'snake_alerts', from`snake_id = any(${snakes}::uuid[])`);
  await copyLarge(from, to, 'readings', from`device_id = any(${devices}::uuid[])`);
  await copyLarge(from, to, 'readings_5m', from`device_id = any(${devices}::uuid[]) and bucket < ${refreshFrom}::timestamptz`, history);

  const kept: Row[] = [];
  for (const w of webhooks) {
    const [device] = await to<{id: string}[]>`
      select id from devices where owner_id = ${localUser} and kind = ${w.kind} and external_id = ${w.external_id}`;
    if (device) kept.push({...(JSON.parse(w.row) as Row), device_id: device.id});
  }
  await insertJson(to, 'webhooks', await columnsOf(to, 'webhooks'), JSON.stringify(kept));
}

const localUrl = new URL(env.databaseUrl);
if (!LOCAL_HOSTS.includes(localUrl.hostname)) {
  throw new Error(`Refusing to overwrite data on ${localUrl.hostname}: POSTGRES_HOST must be localhost`);
}

const email = required('SYNC_TARGET_USER');
const prod = {
  host: required('SYNC_POSTGRES_HOST'),
  port: process.env.SYNC_POSTGRES_PORT || '5432',
  user: required('SYNC_POSTGRES_USER'),
  password: required('SYNC_POSTGRES_PASS'),
  database: required('SYNC_POSTGRES_NAME'),
};
const refreshFrom = `${new Date(Date.now() - REFRESH_DAYS * 86_400_000).toISOString().slice(0, 10)}T00:00:00Z`;

const port = await freePort();
console.log('Opening SSH tunnel');
const tunnel = await openTunnel(port);
const remote = postgres({...prod, host: '127.0.0.1', port, max: 1});
const local = postgres(env.databaseUrl, {max: 1, onnotice: () => {}});

try {
  console.log(`Copying ${email} from prod`);
  await remote.begin('isolation level repeatable read read only', from => local.begin(to => replaceUserData(from, to)));
  await local`call refresh_continuous_aggregate('readings_5m', ${local.unsafe(`'${refreshFrom}'`)}, now() - interval '5 minutes')`;
  console.log('Done. Local users, bridges and logins were kept');
} finally {
  await Promise.all([remote.end(), local.end()]);
  tunnel.kill();
}
