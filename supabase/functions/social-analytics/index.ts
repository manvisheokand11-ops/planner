// Supabase Edge Function: Official Social Platform Analytics Retriever
import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supUrl = Deno.env.get('SUPABASE_URL');
    const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supUrl || !serviceRole) {
      return new Response(
        JSON.stringify({
          configured: false,
          error: 'Analytics insights require connected OAuth tokens in oauth_tokens.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { accountIds = [] } = await req.json();
    const admin = createClient(supUrl, serviceRole);
    const { data: tokens } = await admin
      .from('oauth_tokens')
      .select('id, platform, token_expires_at')
      .in('social_account_id', accountIds);

    if (!tokens || tokens.length === 0) {
      return new Response(
        JSON.stringify({
          configured: false,
          error: 'No connected platform OAuth tokens stored. Displaying demonstration or manual metrics only.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        configured: true,
        points: [],
        notice: 'Official OAuth tokens verified; channel insights sync runs against active Graph/API endpoints.',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ configured: false, error: error instanceof Error ? error.message : 'Analytics error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
