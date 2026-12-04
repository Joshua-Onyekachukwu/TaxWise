import { createClient } from "@supabase/supabase-js";
import { Logger } from '../_shared/logger.ts';
import { parseCsv } from '../_shared/csv-parser.ts';
import { GenericAdapter } from '../_shared/csv-adapters/generic-adapter.ts';
import { NormalizedTransaction } from '../_shared/csv-adapters/types.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-dev-secret',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

async function generateFingerprint(tx: NormalizedTransaction, accountId: string, userId: string): Promise<string> {
  const str = `${tx.date}-${tx.amount}-${tx.description}-${tx.type}-${accountId}-${userId}`;
  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // --- Auth ---
    const isDevelopment = Deno.env.get('ENV') === 'development';
    const devSecret = req.headers.get('X-Dev-Secret');
    let user: { id: string } | null = null;

    if (isDevelopment && devSecret && devSecret === Deno.env.get('DEV_SECRET')) {
      Logger.warn('Bypassing authentication for local development.');
      const { data } = await supabaseAdmin.from('profiles').select('user_id').limit(1).single();
      user = data ? { id: data.user_id } : { id: 'dev-user-id' };
    } else {
      const token = req.headers.get('Authorization')?.replace('Bearer ', '');
      const { data: { user: authUser }, error: authError } = await supabaseAdmin.auth.getUser(token);
      if (authError || !authUser) {
        Logger.error('Authentication failed', { error: authError?.message });
        return json({ error: 'Unauthorized' }, 401);
      }
      user = authUser;
    }
    if (!user) return json({ error: 'Unauthorized' }, 401);

    // --- Input ---
    const formData = await req.formData();
    const accountId = formData.get('accountId') as string | null;
    const file = formData.get('file') as File | null;

    if (!accountId) return json({ error: 'Account ID not provided' }, 400);
    if (!file) return json({ error: 'File not provided' }, 400);

    // accountId is a bank_accounts.id owned by the user
    const { data: account, error: accountError } = await supabaseAdmin
      .from('bank_accounts')
      .select('id, user_id')
      .eq('id', accountId)
      .single();

    if (accountError || !account || account.user_id !== user.id) {
      return json({ error: 'Forbidden' }, 403);
    }

    const fileName = file.name || 'statement.csv';
    const fileType = fileName.toLowerCase().endsWith('.pdf') ? 'pdf' : 'csv';
    const buffer = await file.arrayBuffer();

    // --- Parse ---
    let parsedTransactions: NormalizedTransaction[] = [];
    let parsingProfile: Record<string, unknown> = {};

    if (fileType === 'csv') {
      const text = new TextDecoder().decode(buffer);
      const { headers, rows } = parseCsv(text);
      if (headers.length === 0 || rows.length === 0) {
        return json({ error: 'No transactions found in CSV. Check the file format.' }, 422);
      }
      const adapter = new GenericAdapter();
      const mapping = adapter.mapColumns(headers);
      if (!mapping.date || !mapping.description) {
        return json({ error: 'Could not identify date/description columns in this CSV.' }, 422);
      }
      parsingProfile = { adapter: 'generic', mapping };
      parsedTransactions = (await Promise.all(rows.map(r => adapter.parseRow(r, mapping))))
        .filter(tx => tx.amount > 0 && tx.description);
    } else {
      return json({ error: 'PDF statements are not supported yet. Please export your statement as CSV.' }, 422);
    }

    if (parsedTransactions.length === 0) {
      return json({ error: 'No valid transactions could be extracted from the file.' }, 422);
    }

    // --- Persist raw file to storage ---
    const uploadId = crypto.randomUUID();
    const storagePath = `${user.id}/${uploadId}/${fileName}`;
    const { error: storageError } = await supabaseAdmin.storage
      .from('statements')
      .upload(storagePath, buffer, { contentType: file.type || 'text/csv', upsert: false });
    if (storageError) {
      Logger.error('Storage upload failed', { error: storageError.message });
      // Non-fatal: continue without file_url
    }

    // --- Create upload record ---
    const { data: uploadData, error: uploadError } = await supabaseAdmin
      .from('uploads')
      .insert({
        id: uploadId,
        user_id: user.id,
        bank_account_id: accountId,
        filename: fileName,
        file_url: storageError ? null : storagePath,
        file_type: fileType,
        status: 'processing',
        parsing_profile: parsingProfile,
      })
      .select()
      .single();

    if (uploadError) {
      Logger.error('Upload insert failed', { error: uploadError.message });
      return json({ error: 'Failed to record upload' }, 500);
    }

    // --- Insert transactions (dedup by fingerprint) ---
    const rowsToInsert = await Promise.all(parsedTransactions.map(async (tx) => ({
      user_id: user.id,
      upload_id: uploadData.id,
      bank_account_id: accountId,
      date: tx.date,
      description: tx.description,
      amount: tx.amount,
      type: tx.type,
      currency: tx.currency || 'NGN',
      source: 'upload',
      status: 'pending_review',
      fingerprint: await generateFingerprint(tx, accountId, user.id),
      raw_row: tx.raw_row,
    })));

    const { error: txError, count } = await supabaseAdmin
      .from('transactions')
      .upsert(rowsToInsert, { onConflict: 'user_id,fingerprint', ignoreDuplicates: true });

    if (txError) {
      Logger.error('Transaction insert failed', { error: txError.message });
      await supabaseAdmin.from('uploads')
        .update({ status: 'failed', error_details: txError.message })
        .eq('id', uploadData.id);
      return json({ error: 'Failed to save transactions' }, 500);
    }

    // --- Trigger analysis (categorization + summary) ---
    const { error: queueError } = await supabaseAdmin.functions.invoke('queue-analysis', {
      body: { uploadId: uploadData.id, userId: user.id },
    });
    if (queueError) {
      Logger.error('Failed to queue analysis', { error: queueError.message });
      await supabaseAdmin.from('uploads')
        .update({ status: 'failed', error_details: `Analysis failed: ${queueError.message}` })
        .eq('id', uploadData.id);
      return json({ error: 'Analysis failed to start', uploadId: uploadData.id }, 500);
    }

    return json({ success: true, uploadId: uploadData.id, count });
  } catch (error) {
    Logger.error('Edge function error', { error });
    const message = error instanceof Error ? error.message : String(error);
    return json({ error: message }, 500);
  }
};

Deno.serve(handler);
