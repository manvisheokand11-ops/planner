import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unplug,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORM_LIST, PLATFORMS, formatNumber } from '../../lib/platforms';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import type { SocialPlatform } from '../../types';
import { Badge, Modal, PlatformPill, SubNavBar } from '../ui/Primitives';

const API_LIMITATION_NOTES: Record<SocialPlatform, string> = {
  instagram: 'Instagram Graph API: Requires Business/Creator profile linked to a Facebook Page and HTTPS media URLs.',
  facebook: 'Facebook Graph API: Requires Page admin OAuth token with pages_manage_posts & read_insights scopes.',
  linkedin: 'LinkedIn API: Supports member/organization feed posts; DM messaging requires restricted Partner API access.',
  x: 'X API v2: OAuth 2.0 PKCE with tweet.write and dm.read; character limit 280.',
  pinterest: 'Pinterest v5 API: Requires pins:write and boards:read scopes plus verified image/video URLs.',
  tiktok: 'TikTok Content Posting API: Requires TikTok app audit for direct video publish; manual export supported otherwise.',
  youtube: 'YouTube Data v3: Requires resumable video binary upload; static image posts are unsupported (manual upload workflow).',
};

export const SocialAccountsPage: React.FC = () => {
  const {
    socialAccounts,
    clients,
    apiErrorLogs,
    activeWorkspaceId,
    canManageCompany,
    addSocialAccount,
    updateSocialAccount,
    syncSocialAccount,
    deleteSocialAccount,
    logApiEvent,
    activeClientId,
    navigate,
    pushToast,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [platform, setPlatform] = useState<SocialPlatform>('instagram');
  const [clientId, setClientId] = useState<string>(activeClientId !== 'all' ? activeClientId : clients[0]?.id || '');
  const [accountName, setAccountName] = useState('');
  const [handle, setHandle] = useState('');
  const [oauthStatusMsg, setOauthStatusMsg] = useState<string | null>(null);
  const [checkingOAuth, setCheckingOAuth] = useState(false);

  // Handle OAuth redirect callback (?code=...&state=platform:companyId:...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    if (!code || !state) return;

    const [cbPlatform, cbCompanyId] = state.split(':');
    if (!cbPlatform || !PLATFORMS[cbPlatform as SocialPlatform]) return;

    const handleCallback = async () => {
      try {
        if (isSupabaseConfigured && supabase) {
          const { data, error } = await supabase.functions.invoke('social-oauth', {
            body: {
              action: 'callback',
              platform: cbPlatform,
              code,
              redirectUri: `${window.location.origin}/social-accounts`,
              workspaceId: activeWorkspaceId,
              clientId: cbCompanyId || null,
            },
          });
          if (error || data?.error) {
            const msg = data?.error || error?.message || 'OAuth callback exchange failed.';
            await logApiEvent({
              client_id: cbCompanyId || null,
              platform: cbPlatform as SocialPlatform,
              action: 'oauth',
              status: 'error',
              message: msg,
            });
            pushToast('OAuth callback failed', msg, 'error');
          } else {
            pushToast('OAuth connected', `${PLATFORMS[cbPlatform as SocialPlatform].label} authenticated.`, 'success');
          }
        }
      } finally {
        window.history.replaceState({}, '', '/social-accounts');
      }
    };
    handleCallback();
  }, [activeWorkspaceId, logApiEvent, pushToast]);

  const startOAuthFor = async (targetPlatform: SocialPlatform, targetClientId?: string | null) => {
    setOauthStatusMsg(null);
    const meta = PLATFORMS[targetPlatform];
    setCheckingOAuth(true);
    try {
      // Check local/server backend first, then Supabase Edge Function
      const localRes = await fetch('/api/social/oauth/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: targetPlatform,
          clientId: targetClientId || clientId || '',
          redirectUri: `${window.location.origin}/social-accounts`,
        }),
      }).catch(() => null);

      if (localRes && localRes.headers.get('content-type')?.includes('application/json')) {
        const localData = await localRes.json();
        if (localData.configured && localData.authorizationUrl) {
          window.location.href = localData.authorizationUrl;
          return;
        }
        if (localData.configured === false && (!isSupabaseConfigured || !supabase)) {
          const msg = localData.error || `Missing ${meta.oauthEnvVar} credentials.`;
          setOauthStatusMsg(`${msg} ${API_LIMITATION_NOTES[targetPlatform]}`);
          await logApiEvent({
            client_id: targetClientId ?? null,
            platform: targetPlatform,
            action: 'oauth',
            status: 'warning',
            message: msg,
          });
          return;
        }
      }

      if (!isSupabaseConfigured || !supabase) {
        const msg = `Official ${meta.label} OAuth requires ${meta.oauthEnvVar} configured in backend environment secrets.`;
        setOauthStatusMsg(`${msg} ${API_LIMITATION_NOTES[targetPlatform]}`);
        return;
      }

      const { data, error } = await supabase.functions.invoke('social-oauth', {
        body: {
          action: 'start',
          platform: targetPlatform,
          clientId: targetClientId || clientId || '',
          redirectUri: `${window.location.origin}/social-accounts`,
        },
      });
      if (error || !data?.configured) {
        const errMsg = data?.error || `OAuth credentials (${meta.oauthEnvVar}) not configured.`;
        setOauthStatusMsg(`${errMsg} ${API_LIMITATION_NOTES[targetPlatform]}`);
        await logApiEvent({
          client_id: targetClientId ?? null,
          platform: targetPlatform,
          action: 'oauth',
          status: 'warning',
          message: errMsg,
        });
      } else if (data?.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      }
    } catch (err) {
      setOauthStatusMsg(err instanceof Error ? err.message : 'Unable to initialize OAuth.');
    } finally {
      setCheckingOAuth(false);
    }
  };

  const handleSavePlanningProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName.trim() || !handle.trim()) {
      pushToast('Missing fields', 'Enter account name and handle.', 'error');
      return;
    }
    await addSocialAccount({
      client_id: clientId || null,
      platform,
      account_name: accountName.trim(),
      handle: handle.trim(),
      followers_count: 0,
      connection_status: 'disconnected',
      oauth_configured: false,
      messaging_supported: PLATFORMS[platform].supportsMessagingApi,
      last_synced_at: null,
    });
    setAccountName('');
    setHandle('');
    setOauthStatusMsg(null);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <SubNavBar
        items={[
          { label: 'Content Planner', active: false, onClick: () => navigate('planner') },
          { label: 'Create Post', active: false, onClick: () => navigate('create-post') },
          { label: 'Scheduled Posts', active: false, onClick: () => navigate('scheduled-posts') },
          { label: 'Social Accounts', active: true, onClick: () => navigate('social-accounts') },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="sf-page-title">Social Accounts & Official OAuth</h2>
          <p className="text-xs text-[#525252] mt-1">
            Official API connections, token expiry checks, scope validation, and manual planning profiles.
          </p>
        </div>
        <button
          onClick={() => {
            setOauthStatusMsg(null);
            setModalOpen(true);
          }}
          className="sf-btn-primary text-xs self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Social Account</span>
        </button>
      </div>

      {/* Security & Capabilities Banner */}
      <div className="sf-card p-4 flex flex-wrap items-center justify-between gap-3 bg-[#FAFAFA]">
        <div className="flex items-center gap-2 text-xs text-[#171717]">
          <ShieldCheck className="w-4 h-4 text-[#525252] shrink-0" />
          <span>
            Tokens are AES-GCM encrypted server-side; PLANNER never simulates OAuth connections or exposes App Secrets to the browser.
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PLATFORM_LIST.map((pl) => (
            <PlatformPill key={pl.id} platform={pl.id} compact />
          ))}
        </div>
      </div>

      {/* Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {socialAccounts.map((acc) => {
          const client = clients.find((c) => c.id === acc.client_id);
          const tokenExpired =
            acc.connection_status === 'expired' ||
            (acc.token_expires_at ? new Date(acc.token_expires_at) <= new Date() : false);
          const statusVariant = tokenExpired
            ? 'error'
            : acc.connection_status === 'connected'
              ? 'sage'
              : acc.connection_status === 'demo'
                ? 'beige'
                : 'neutral';

          return (
            <div key={acc.id} className="sf-card p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <PlatformPill platform={acc.platform} />
                  <Badge variant={statusVariant}>
                    {tokenExpired
                      ? 'Token Expired'
                      : acc.connection_status === 'demo'
                        ? 'Demo Profile'
                        : acc.connection_status}
                  </Badge>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-[#EEEEEE] border border-[#D4D4D4] flex items-center justify-center text-sm font-semibold text-[#171717] shrink-0">
                    {acc.avatar_url ? (
                      <img src={acc.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
                    ) : (
                      acc.account_name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#171717] truncate">{acc.account_name}</h3>
                    <p className="text-xs text-[#525252] truncate">{acc.handle}</p>
                    {client && <p className="text-[11px] text-[#171717] mt-0.5 truncate">{client.name}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-[#E5E5E5] text-xs">
                  <div>
                    <p className="text-[11px] text-[#525252]">Followers</p>
                    <p className="font-semibold text-[#171717] mt-0.5">{formatNumber(acc.followers_count)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#525252]">Last Sync</p>
                    <p className="font-medium text-[#171717] mt-0.5">
                      {acc.last_synced_at ? new Date(acc.last_synced_at).toLocaleDateString() : 'Not synced'}
                    </p>
                  </div>
                </div>

                {acc.scopes && acc.scopes.length > 0 && (
                  <p className="text-[10px] text-[#737373] mt-2 truncate">
                    Scopes: {acc.scopes.join(', ')}
                  </p>
                )}
                {acc.last_error && (
                  <p className="text-[11px] text-[#991B1B] mt-2">{acc.last_error}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E5E5]">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => syncSocialAccount(acc.id)}
                    className="sf-btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{acc.oauth_configured ? 'Sync' : 'Verify Token'}</span>
                  </button>
                  {(tokenExpired || !acc.oauth_configured) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPlatform(acc.platform);
                        setClientId(acc.client_id || '');
                        setModalOpen(true);
                        startOAuthFor(acc.platform, acc.client_id);
                      }}
                      className="sf-btn-primary px-2.5 py-1.5 text-xs"
                    >
                      Reconnect OAuth
                    </button>
                  )}
                </div>

                {canManageCompany && (
                  <div className="flex items-center gap-1">
                    {acc.connection_status === 'connected' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSocialAccount(acc.id, {
                            connection_status: 'disconnected',
                            oauth_configured: false,
                          })
                        }
                        className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#F5F5F5]"
                        title="Disconnect OAuth"
                      >
                        <Unplug className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => deleteSocialAccount(acc.id)}
                      className="p-1.5 rounded-lg text-[#525252] hover:text-[#991B1B] hover:bg-[#F5ECEC]"
                      title="Remove account"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* API Limitations & Recent Connection Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="sf-card p-6 space-y-3">
          <h3 className="sf-section-title">Official API Capabilities & Limitations</h3>
          <div className="space-y-2">
            {(['instagram', 'facebook', 'linkedin', 'youtube', 'pinterest'] as SocialPlatform[]).map((p) => (
              <div key={p} className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs">
                <p className="font-semibold text-[#171717]">{PLATFORMS[p].label}</p>
                <p className="text-[#525252] mt-0.5">{API_LIMITATION_NOTES[p]}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="sf-card p-6 space-y-3">
          <h3 className="sf-section-title">API Connection & Error Logs</h3>
          {apiErrorLogs.length === 0 ? (
            <p className="text-xs text-[#525252]">No API events recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {apiErrorLogs.slice(0, 20).map((log) => (
                <div key={log.id} className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#171717] uppercase">{log.platform}</span>
                      <Badge
                        variant={
                          log.status === 'success' ? 'sage' : log.status === 'error' ? 'error' : 'beige'
                        }
                      >
                        {log.action} · {log.status}
                      </Badge>
                    </div>
                    <p className="text-[#525252] mt-1">{log.message}</p>
                  </div>
                  <span className="text-[10px] text-[#737373] whitespace-nowrap">
                    {new Date(log.created_at).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Social Account Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Connect or Add Social Account"
        subtitle="Connect via official OAuth when backend App Secrets are set, or add a profile for manual scheduling."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Platform</label>
              <select
                value={platform}
                onChange={(e) => {
                  setPlatform(e.target.value as SocialPlatform);
                  setOauthStatusMsg(null);
                }}
                className="sf-input"
              >
                {PLATFORM_LIST.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Company</label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="sf-input"
              >
                <option value="">Agency General</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
                <KeyRound className="w-4 h-4 text-[#525252]" />
                <span>Authorize {PLATFORMS[platform].label} via OAuth</span>
              </div>
              <button
                type="button"
                disabled={checkingOAuth}
                onClick={() => startOAuthFor(platform, clientId)}
                className="sf-btn-primary text-xs"
              >
                {checkingOAuth ? 'Checking...' : 'Connect OAuth'}
              </button>
            </div>
            <p className="text-[11px] text-[#525252]">{API_LIMITATION_NOTES[platform]}</p>
            {oauthStatusMsg && (
              <div className="p-2.5 rounded-lg bg-[#FFFFFF] border border-[#D4D4D4] text-[11px] text-[#171717] flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#525252] shrink-0 mt-0.5" />
                <span>{oauthStatusMsg}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSavePlanningProfile} className="space-y-3 pt-2 border-t border-[#E5E5E5]">
            <p className="text-xs font-medium text-[#171717]">
              Or add profile for content planning & manual publishing (Disconnected):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Account display name"
                className="sf-input"
              />
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@handle"
                className="sf-input"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="sf-btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" className="sf-btn-secondary text-xs">
                Save Planning Profile
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
};
