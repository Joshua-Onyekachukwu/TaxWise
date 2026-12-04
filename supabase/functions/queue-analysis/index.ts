/// <reference types="https://deno.land/x/deno/cli/types/lib.deno.d.ts" />
import { createClient } from '@supabase/supabase-js';
import { Logger } from '../_shared/logger.ts';
import { AnalysisEngine } from '../_shared/analysis/engine.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { uploadId, userId } = await req.json();
    if (!uploadId || !userId) {
      return new Response(JSON.stringify({ error: 'uploadId and userId are required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Authorization: only the service role (internal invoke) or the owning user may trigger analysis.
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const isServiceRole = token === serviceRoleKey;

    if (!isServiceRole) {
      const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !user || user.id !== userId) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }
    }

    // Verify the upload belongs to the user before analyzing
    const { data: upload, error: uploadError } = await supabaseAdmin
      .from('uploads')
      .select('id, user_id, status')
      .eq('id', uploadId)
      .single();

    if (uploadError || !upload || upload.user_id !== userId) {
      return new Response(JSON.stringify({ error: 'Upload not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    await supabaseAdmin.from('uploads')
      .update({ status: 'processing' })
      .eq('id', uploadId);

    const analysisEngine = new AnalysisEngine(supabaseAdmin);
    const result = await analysisEngine.runAnalysis(uploadId, userId);

    await supabaseAdmin.from('uploads')
      .update({ status: 'completed' })
      .eq('id', uploadId);

    return new Response(JSON.stringify({ success: true, ...result }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
      status: 200,
    });

  } catch (error) {
    Logger.error('Queue analysis error:', { error });
    const message = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: message }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
      status: 500,
    });
  }
};

Deno.serve(handler);
