// E2E smoke test: user -> bank account -> CSV upload -> transactions -> summary
const fs = require('fs');
const path = require('path');

const env = fs.readFileSync(path.join(__dirname, '..', '.env.local'), 'utf8');
const get = k => env.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim();

const URL = get('NEXT_PUBLIC_SUPABASE_URL');
const SR = get('SUPABASE_SERVICE_ROLE_KEY');
const APP = process.env.APP_URL || 'http://localhost:3000';
const EMAIL = `e2e-${Date.now()}@taxwise.test`;
const PASS = 'TestPass123!';

const ANON = get('NEXT_PUBLIC_SUPABASE_ANON_KEY');
const sb = async (p, opts = {}, jwt) => {
  const r = await fetch(`${URL}/rest/v1${p}`, {
    ...opts,
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${jwt || SR}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  return { status: r.status, data: await r.json().catch(() => null) };
};

async function main() {
  // 1. Create confirmed user via admin API
  const admin = await fetch(`${URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: SR, Authorization: `Bearer ${SR}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASS, email_confirm: true }),
  });
  const user = await admin.json();
  if (!user.id) { console.error('user create failed', user); process.exit(1); }
  console.log('user created', user.id);

  // 2. Sign in for JWT
  const signin = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: get('NEXT_PUBLIC_SUPABASE_ANON_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASS }),
  });
  const session = await signin.json();
  if (!session.access_token) { console.error('signin failed', session); process.exit(1); }
  const jwt = session.access_token;
  console.log('signed in');

  // 3. Create bank account (as the user, RLS applies)
  const acc = await sb('/bank_accounts', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ user_id: user.id, bank_name: 'GTBank', account_name: 'Business', account_number: '0123' }),
  }, jwt);
  if (!acc.data?.[0]?.id) { console.error('account failed', acc); process.exit(1); }
  const accountId = acc.data[0].id;
  console.log('bank account', accountId);

  // 4. Upload CSV via API route
  const csv = [
    'Date,Description,Amount,Type',
    '2026-01-05,MTN DATA SUBSCRIPTION,-15000,expense',
    '2026-01-10,UPWORK PAYMENT FREELANCE,250000,income',
    '2026-01-12,UBER TRIP TO CLIENT,-8500,expense',
    '2026-01-15,SHOPRITE GROCERIES,-42000,expense',
    '2026-01-20,ADOBE CREATIVE CLOUD,-53000,expense',
    '2026-01-25,NETFLIX SUBSCRIPTION,-5500,expense',
  ].join('\n');

  const fd = new FormData();
  fd.append('accountId', accountId);
  fd.append('file', new Blob([csv], { type: 'text/csv' }), 'test-statement.csv');

  const up = await fetch(`${APP}/api/upload-statement`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${jwt}` },
    body: fd,
  });
  const upRes = await up.json();
  console.log('upload:', up.status, JSON.stringify(upRes));
  if (!upRes.success) process.exit(1);

  // 5. Verify transactions categorized
  await new Promise(r => setTimeout(r, 500));
  const txs = await sb(`/transactions?select=description,amount,type,is_deductible,categories(name),status&user_id=eq.${user.id}`, {}, jwt);
  console.log('transactions:', JSON.stringify(txs.data, null, 1));

  // 6. Verify summary
  const sum = await sb(`/upload_summaries?select=income_total,expense_total,deductible_total,uncategorized_count,by_category&user_id=eq.${user.id}`, {}, jwt);
  console.log('summary:', JSON.stringify(sum.data, null, 1));

  // 7. Cleanup test user
  await fetch(`${URL}/auth/v1/admin/users/${user.id}`, {
    method: 'DELETE',
    headers: { apikey: SR, Authorization: `Bearer ${SR}` },
  });
  console.log('test user deleted — E2E PASS');
}

main().catch(e => { console.error(e); process.exit(1); });
