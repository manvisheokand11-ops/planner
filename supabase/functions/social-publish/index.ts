// Supabase Edge Function: Official Social Media Publisher
// Never simulates publishing; requires valid encrypted OAuth tokens in oauth_tokens.

import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function decryptToken(packedB64: string, rawSecret: string): Promise<string> {
  const bytes = Uint8Array.from(atob(packedB64), (c) => c.charCodeAt(0));
  const iv = bytes.slice(0, 12);
  const data = bytes.slice(12);
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(rawSecret));
  const key = await crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
  return new TextDecoder().decode(plain);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ ok: false, error: 'Missing Authorization header.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { postId, caption, hashtags = [], mediaUrls = [], platforms = [] } = await req.json();
    const supUrl = Deno.env.get('SUPABASE_URL');
    const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const encSecret = Deno.env.get('OAUTH_TOKEN_ENCRYPTION_KEY');

    if (!supUrl || !serviceRole || !encSecret) {
      return new Response(
        JSON.stringify({
          ok: false,
          error:
            'Publishing backend secrets (SUPABASE_SERVICE_ROLE_KEY / OAUTH_TOKEN_ENCRYPTION_KEY) are not configured. Use Manual Publishing workflow or configure Edge Function secrets.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const admin = createClient(supUrl, serviceRole);
    const { data: tokens } = await admin
      .from('oauth_tokens')
      .select('*, social_accounts(*)')
      .in('platform', platforms);

    if (!tokens || tokens.length === 0) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'No encrypted OAuth tokens exist for the target social channels. Connect an OAuth account first.',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const fullCopy = [caption, ...(hashtags || [])].filter(Boolean).join('\n\n');
    const firstToken = tokens[0];
    if (firstToken.token_expires_at && new Date(firstToken.token_expires_at) <= new Date()) {
      return new Response(
        JSON.stringify({ ok: false, error: `OAuth token expired for ${firstToken.platform}. Reconnect required.` }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const accessToken = await decryptToken(firstToken.encrypted_access_token, encSecret);
    const accountId = firstToken.social_accounts?.platform_account_id;

    if (firstToken.platform === 'youtube' || firstToken.platform === 'tiktok') {
      return new Response(
        JSON.stringify({
          ok: false,
          error: `${firstToken.platform.toUpperCase()} API requires direct resumable video binary upload and verified audit permissions. Download the asset from Content Library for manual upload.`,
        }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (firstToken.platform === 'facebook' && accountId) {
      const fbRes = await fetch(`https://graph.facebook.com/v20.0/${accountId}/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: fullCopy, access_token: accessToken }),
      });
      const fbData = await fbRes.json();
      if (!fbRes.ok || !fbData.id) {
        throw new Error(fbData.error?.message || 'Facebook Graph API rejected the publish request.');
      }
      return new Response(
        JSON.stringify({
          ok: true,
          externalPostId: fbData.id,
          publishedUrl: `https://www.facebook.com/${fbData.id}`,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (firstToken.platform === 'instagram' && accountId) {
      if (!mediaUrls[0] || !String(mediaUrls[0]).startsWith('http')) {
        throw new Error('Instagram Graph API requires a publicly reachable HTTPS image or video URL.');
      }
      const createRes = await fetch(`https://graph.facebook.com/v20.0/${accountId}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: mediaUrls[0],
          caption: fullCopy,
          access_token: accessToken,
        }),
      });
      const createData = await createRes.json();
      if (!createRes.ok || !createData.id) {
        throw new Error(createData.error?.message || 'Instagram media container creation failed.');
      }
      const pubRes = await fetch(`https://graph.facebook.com/v20.0/${accountId}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creation_id: createData.id, access_token: accessToken }),
      });
      const pubData = await pubRes.json();
      if (!pubRes.ok || !pubData.id) {
        throw new Error(pubData.error?.message || 'Instagram media_publish failed.');
      }
      return new Response(
        JSON.stringify({ ok: true, externalPostId: pubData.id, publishedUrl: 'https://www.instagram.com/' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: false,
        error: `Account metadata (platform_account_id) is incomplete for ${firstToken.platform} (${postId}). Reconnect via OAuth.`,
      }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ ok: false, error: error instanceof Error ? error.message : 'Publishing error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
