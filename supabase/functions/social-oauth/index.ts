// Supabase Edge Function: Official Social Platform OAuth Start & Encrypted Callback Handler
// Configure secrets securely via:
//   supabase secrets set META_APP_ID=... META_APP_SECRET=... LINKEDIN_CLIENT_ID=... LINKEDIN_CLIENT_SECRET=...
//   supabase secrets set GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... PINTEREST_APP_ID=... PINTEREST_APP_SECRET=...
//   supabase secrets set X_CLIENT_ID=... X_CLIENT_SECRET=... OAUTH_TOKEN_ENCRYPTION_KEY=...

import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const PLATFORM_OAUTH_MAP: Record<
  string,
  {
    clientIdEnv: string;
    clientSecretEnv: string;
    authUrl: string;
    tokenUrl: string;
    scopes: string;
  }
> = {
  instagram: {
    clientIdEnv: 'META_APP_ID',
    clientSecretEnv: 'META_APP_SECRET',
    authUrl: 'https://www.facebook.com/v20.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v20.0/oauth/access_token',
    scopes: 'instagram_basic,instagram_content_publish,instagram_manage_insights,pages_show_list',
  },
  facebook: {
    clientIdEnv: 'META_APP_ID',
    clientSecretEnv: 'META_APP_SECRET',
    authUrl: 'https://www.facebook.com/v20.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v20.0/oauth/access_token',
    scopes: 'pages_manage_posts,pages_read_engagement,pages_show_list,read_insights',
  },
  linkedin: {
    clientIdEnv: 'LINKEDIN_CLIENT_ID',
    clientSecretEnv: 'LINKEDIN_CLIENT_SECRET',
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    scopes: 'openid profile w_member_social w_organization_social r_organization_social',
  },
  x: {
    clientIdEnv: 'X_CLIENT_ID',
    clientSecretEnv: 'X_CLIENT_SECRET',
    authUrl: 'https://twitter.com/i/oauth2/authorize',
    tokenUrl: 'https://api.twitter.com/2/oauth2/token',
    scopes: 'tweet.read tweet.write users.read offline.access',
  },
  pinterest: {
    clientIdEnv: 'PINTEREST_APP_ID',
    clientSecretEnv: 'PINTEREST_APP_SECRET',
    authUrl: 'https://www.pinterest.com/oauth/',
    tokenUrl: 'https://api.pinterest.com/v5/oauth/token',
    scopes: 'boards:read,pins:read,pins:write,user_accounts:read',
  },
  tiktok: {
    clientIdEnv: 'TIKTOK_CLIENT_KEY',
    clientSecretEnv: 'TIKTOK_CLIENT_SECRET',
    authUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
    scopes: 'user.info.basic,video.publish',
  },
  youtube: {
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
    authUrl: 'https://accounts.google.com/o/oauth2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes:
      'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly',
  },
};

async function encryptToken(plaintext: string, rawSecret: string): Promise<string> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(rawSecret));
  const key = await crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plaintext));
  const packed = new Uint8Array(iv.length + cipher.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(cipher), iv.length);
  return btoa(String.fromCharCode(...packed));
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { action = 'start', platform, redirectUri, code, codeVerifier, workspaceId, clientId: companyId } = body;
    const config = PLATFORM_OAUTH_MAP[platform];

    if (!config) {
      return new Response(JSON.stringify({ configured: false, error: 'Unsupported platform.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const appId = Deno.env.get(config.clientIdEnv);
    const appSecret = Deno.env.get(config.clientSecretEnv);
    if (!appId) {
      return new Response(
        JSON.stringify({
          configured: false,
          requiredSecret: `${config.clientIdEnv} / ${config.clientSecretEnv}`,
          error: `OAuth credentials (${config.clientIdEnv}) are not configured on the backend.`,
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'start') {
      const state = `${platform}:${companyId || ''}:${crypto.randomUUID()}`;
      const params = new URLSearchParams({
        client_id: appId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: config.scopes,
        state,
        ...(platform === 'youtube' ? { access_type: 'offline', prompt: 'consent' } : {}),
      });
      return new Response(
        JSON.stringify({ configured: true, state, authorizationUrl: `${config.authUrl}?${params.toString()}` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Callback token exchange
    if (action === 'callback') {
      if (!appSecret || !code) {
        return new Response(
          JSON.stringify({
            configured: Boolean(appSecret),
            error: !appSecret
              ? `Missing ${config.clientSecretEnv} secret for token exchange.`
              : 'Authorization code is required.',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const tokenParams = new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
      });

      const tokenRes = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenParams.toString(),
      });
      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.access_token) {
        return new Response(
          JSON.stringify({
            configured: true,
            error: tokenData.error_description || tokenData.error?.message || 'OAuth token exchange failed.',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const expiresAt = tokenData.expires_in
        ? new Date(Date.now() + Number(tokenData.expires_in) * 1000).toISOString()
        : null;

      const supUrl = Deno.env.get('SUPABASE_URL');
      const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      const encSecret = Deno.env.get('OAUTH_TOKEN_ENCRYPTION_KEY') || appSecret;

      if (supUrl && serviceRole && workspaceId) {
        const admin = createClient(supUrl, serviceRole);
        const encAccess = await encryptToken(tokenData.access_token, encSecret);
        const encRefresh = tokenData.refresh_token ? await encryptToken(tokenData.refresh_token, encSecret) : null;

        const { data: accRow, error: accErr } = await admin
          .from('social_accounts')
          .insert({
            workspace_id: workspaceId,
            client_id: companyId || null,
            platform,
            account_name: `${platform.toUpperCase()} Connected Channel`,
            handle: `@${platform}_oauth`,
            connection_status: 'connected',
            oauth_configured: true,
            oauth_provider: platform,
            token_expires_at: expiresAt,
            scopes: config.scopes.split(/[,\s]+/).filter(Boolean),
            last_synced_at: new Date().toISOString(),
          })
          .select('*')
          .single();

        if (!accErr && accRow) {
          await admin.from('oauth_tokens').insert({
            workspace_id: workspaceId,
            social_account_id: accRow.id,
            platform,
            encrypted_access_token: encAccess,
            encrypted_refresh_token: encRefresh,
            token_expires_at: expiresAt,
            scopes: accRow.scopes,
          });
          await admin.from('api_logs').insert({
            workspace_id: workspaceId,
            client_id: companyId || null,
            platform,
            action: 'oauth',
            status: 'success',
            message: `OAuth token stored securely (encrypted) for ${platform}.`,
          });
          return new Response(JSON.stringify({ configured: true, account: accRow }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      return new Response(
        JSON.stringify({
          configured: true,
          tokenExpiresAt: expiresAt,
          scopes: config.scopes.split(/[,\s]+/).filter(Boolean),
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: 'Unknown action.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'OAuth error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
