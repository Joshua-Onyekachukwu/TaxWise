// One-off: apply supabase/migrations/*.sql to the remote DB via the pooler.
// Finds the correct pooler region by trying session-mode connections.
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const REF = 'zrughfpuilzchtrfjzlg';
const PASS = encodeURIComponent('Cyb3r3nc3Pa55word1%');
const REGIONS = [
  'us-east-1','us-east-2','us-west-1','us-west-2','ca-central-1','sa-east-1',
  'eu-west-1','eu-west-2','eu-west-3','eu-central-1','eu-central-2','eu-north-1',
  'eu-south-1','eu-south-2','ap-southeast-1','ap-southeast-2',
  'ap-northeast-1','ap-northeast-2','ap-south-1','ap-south-2','af-south-1',
];

async function tryRegion(region) {
  const client = new Client({
    host: `aws-0-${region}.pooler.supabase.com`,
    port: 5432,
    user: `postgres.${REF}`,
    password: decodeURIComponent(PASS),
    database: 'postgres',
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 8000,
  });
  try {
    await client.connect();
    await client.query('select 1');
    return client;
  } catch (e) {
    try { await client.end(); } catch {}
    return null;
  }
}

async function main() {
  let client = null;
  let usedRegion = null;
  for (const r of REGIONS) {
    process.stdout.write(`trying ${r}... `);
    client = await tryRegion(r);
    if (client) { usedRegion = r; console.log('OK'); break; }
    console.log('fail');
  }
  if (!client) { console.error('No region connected'); process.exit(1); }
  console.log(`Connected via ${usedRegion}`);

  // Record applied migrations so `supabase migration list` stays consistent
  await client.query(`CREATE SCHEMA IF NOT EXISTS supabase_migrations`);
  await client.query(`CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
    version text PRIMARY KEY,
    statements text[],
    name text
  )`);

  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();

  for (const file of files) {
    const version = file.split('_')[0];
    const { rows } = await client.query(
      'SELECT version FROM supabase_migrations.schema_migrations WHERE version = $1', [version]);
    if (rows.length) { console.log(`skip ${file} (applied)`); continue; }

    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        'INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES ($1, $2)',
        [version, file]);
      await client.query('COMMIT');
      console.log(`applied ${file}`);
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(`FAILED ${file}: ${e.message}`);
      process.exit(1);
    }
  }
  await client.end();
  console.log('All migrations applied.');
}

main().catch(e => { console.error(e); process.exit(1); });
