import type {Sql} from '../migrate';
import {createSecretBox, requiredEnv} from '@ex-operato/api-kit';

interface Row {
  id: string;
  key: string;
  hash: string;
}

const keyed = (sql: Sql) =>
  sql<Row[]>`select id, govee_api_key_enc as key, password_hash as hash from users where govee_api_key_enc is not null for update`;

export async function up(sql: Sql) {
  await sql`update users set govee_api_key_enc = null, govee_last_error = null where password_hash is null and govee_api_key_enc is not null`;
  const rows = await keyed(sql);
  if (!rows.length) return;
  const old = createSecretBox(requiredEnv('POSTGRES_ENCRYPTION_KEY'));
  for (const r of rows) {
    const enc = await createSecretBox(r.hash).encryptSecret(await old.decryptSecret(r.key));
    await sql`update users set govee_api_key_enc = ${enc} where id = ${r.id}`;
  }
}

export async function down(sql: Sql) {
  const rows = await keyed(sql);
  if (!rows.length) return;
  const old = createSecretBox(requiredEnv('POSTGRES_ENCRYPTION_KEY'));
  for (const r of rows) {
    const enc = await old.encryptSecret(await createSecretBox(r.hash).decryptSecret(r.key));
    await sql`update users set govee_api_key_enc = ${enc} where id = ${r.id}`;
  }
}
