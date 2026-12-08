// Grant admin access to a user by email.
// Usage: node scripts/make-admin.cjs you@example.com
// Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local.
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Minimal .env.local parser (no dotenv dependency).
function loadEnv(file) {
  const env = {};
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#')) {
      env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return env;
}

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: node scripts/make-admin.cjs <email>');
    process.exit(1);
  }

  const env = loadEnv(path.join(__dirname, '..', '.env.local'));
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Find the auth user by email.
  let userId = null;
  const { data: profile } = await supabase
    .from('profiles')
    .select('user_id')
    .ilike('email', email)
    .maybeSingle();

  if (profile?.user_id) {
    userId = profile.user_id;
  } else {
    // Fall back to listing auth users (profile row may not exist yet).
    let page = 1;
    const perPage = 200;
    for (;;) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
      if (error) throw error;
      const match = (data.users || []).find(
        (u) => u.email && u.email.toLowerCase() === email.toLowerCase()
      );
      if (match) { userId = match.id; break; }
      if ((data.users || []).length < perPage) break;
      page += 1;
    }
  }

  if (!userId) {
    console.error(`No user found with email: ${email}`);
    process.exit(1);
  }

  // Set the flag (insert profile row only if none exists).
  const { data: existing } = await supabase
    .from('profiles')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  const result = existing
    ? await supabase
        .from('profiles')
        .update({ is_admin: true })
        .eq('user_id', userId)
        .select('user_id, email, is_admin')
        .single()
    : await supabase
        .from('profiles')
        .insert({ user_id: userId, email, is_admin: true })
        .select('user_id, email, is_admin')
        .single();

  if (result.error) {
    console.error('Failed to grant admin:', result.error.message);
    process.exit(1);
  }

  console.log(`Admin granted: ${result.data.email} (${result.data.user_id}) is_admin=${result.data.is_admin}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
