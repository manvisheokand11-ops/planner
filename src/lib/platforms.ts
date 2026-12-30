import { SocialPlatform } from '../types';

export interface PlatformMeta {
  id: SocialPlatform;
  label: string;
  shortLabel: string;
  charLimit: number;
  hashtagLimit: number;
  mutedDot: string;
  oauthEnvVar: string;
  supportsMessagingApi: boolean;
  apiNotes: string;
}

export const PLATFORMS: Record<SocialPlatform, PlatformMeta> = {
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    shortLabel: 'IG',
    charLimit: 2200,
    hashtagLimit: 30,
    mutedDot: '#49372F',
    oauthEnvVar: 'META_APP_ID / META_APP_SECRET',
    supportsMessagingApi: true,
    apiNotes: 'Requires Meta Business App with instagram_basic & instagram_content_publish.',
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    shortLabel: 'FB',
    charLimit: 63206,
    hashtagLimit: 10,
    mutedDot: '#806451',
    oauthEnvVar: 'META_APP_ID / META_APP_SECRET',
    supportsMessagingApi: true,
    apiNotes: 'Requires Facebook Page OAuth & pages_manage_posts approval.',
  },
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn',
    shortLabel: 'IN',
    charLimit: 3000,
    hashtagLimit: 8,
    mutedDot: '#81766B',
    oauthEnvVar: 'LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET',
    supportsMessagingApi: false,
    apiNotes: 'Supports organization sharing via w_organization_social; DM API is restricted.',
  },
  x: {
    id: 'x',
    label: 'X',
    shortLabel: 'X',
    charLimit: 280,
    hashtagLimit: 4,
    mutedDot: '#302720',
    oauthEnvVar: 'X_CLIENT_ID / X_CLIENT_SECRET',
    supportsMessagingApi: true,
    apiNotes: 'Uses X API v2 OAuth 2.0 PKCE with tweet.write and dm.read scopes.',
  },
  pinterest: {
    id: 'pinterest',
    label: 'Pinterest',
    shortLabel: 'PIN',
    charLimit: 500,
    hashtagLimit: 10,
    mutedDot: '#B99A72',
    oauthEnvVar: 'PINTEREST_APP_ID / PINTEREST_APP_SECRET',
    supportsMessagingApi: false,
    apiNotes: 'Requires Pinterest v5 OAuth with pins:write and boards:read.',
  },
  tiktok: {
    id: 'tiktok',
    label: 'TikTok',
    shortLabel: 'TT',
    charLimit: 2200,
    hashtagLimit: 12,
    mutedDot: '#634C41',
    oauthEnvVar: 'TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET',
    supportsMessagingApi: false,
    apiNotes: 'Requires TikTok Content Posting API audit for direct publishing.',
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    shortLabel: 'YT',
    charLimit: 5000,
    hashtagLimit: 15,
    mutedDot: '#9E856F',
    oauthEnvVar: 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET',
    supportsMessagingApi: false,
    apiNotes: 'Requires Google Cloud OAuth with youtube.upload and youtube.force-ssl.',
  },
};

export const PLATFORM_LIST: PlatformMeta[] = Object.values(PLATFORMS);

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString();
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const safe = Number(amount);
  const val = Number.isFinite(safe) ? safe : 0;
  const code = (currency || 'INR').toUpperCase();
  if (code === 'INR') {
    return `₹${val.toLocaleString('en-IN')}`;
  }
  const symbolMap: Record<string, string> = {
    USD: '$',
    GBP: '£',
    EUR: '€',
    AUD: 'A$',
  };
  const prefix = symbolMap[code] ? `${symbolMap[code]} ` : `${code} `;
  return `${prefix}${val.toLocaleString('en-US')}`;
}
