import type {
  Client,
  CompanyBrandProfile,
  MediaAssetKind,
  NavRoute,
  TeamRole,
} from '../types';

export function normalizeRole(role?: string | null): TeamRole {
  if (role === 'super_admin' || role === 'admin') return 'super_admin';
  if (role === 'company_manager' || role === 'manager') return 'company_manager';
  if (role === 'team_member' || role === 'content_creator' || role === 'editor') return 'team_member';
  if (role === 'client' || role === 'viewer') return 'client';
  return 'team_member';
}

export function routeFromPathname(pathname: string): NavRoute {
  const clean = pathname.replace(/^\/+|\/+$/g, '') as NavRoute;
  const valid: NavRoute[] = [
    'dashboard',
    'client-portal',
    'clients',
    'company-management',
    'planner',
    'create-post',
    'scheduled-posts',
    'social-accounts',
    'content-library',
    'campaigns',
    'approvals',
    'ai-studio',
    'team',
    'tasks',
    'task-calendar',
    'analytics',
    'reports',
    'super-admin',
    'user-management',
    'notifications',
    'security',
    'billing',
    'settings',
  ];
  return valid.includes(clean) ? clean : 'dashboard';
}

export function buildBrandProfileForCompany(
  c: Partial<Client> & { id: string; name: string; industry: string }
): CompanyBrandProfile {
  return {
    company_id: c.id,
    industry: c.industry,
    location: c.location || 'Global',
    description: c.description || '',
    services: c.services ?? [],
    content_focus: c.content_focus ?? [],
    target_audience: c.target_audience || '',
    preferred_tone: c.brand_voice || 'Professional, trustworthy, and clear',
    brand_colors: c.brand_colors ?? ['#171717', '#F5F5F5', '#737373'],
    brand_fonts: c.brand_fonts ?? ['Inter'],
    brand_guidelines: c.brand_guidelines || '',
    ai_system_instructions: `Act as a senior social media strategist for ${c.name} (${c.industry}${
      c.location ? ` in ${c.location}` : ''
    }). Align every post idea, caption, script, and strategy with their services, target audience, and preferred tone.`,
    compliance_rules: c.brand_profile?.compliance_rules ?? [
      'Avoid fabricating unverified testimonials, certifications, or guarantees.',
      'Flag claims requiring client verification before publication.',
    ],
    updated_at: new Date().toISOString(),
  };
}

export function pickClientTableFields(input: Partial<Client>) {
  const payload: Record<string, unknown> = {};
  const keys: (keyof Client)[] = [
    'name',
    'logo_url',
    'industry',
    'location',
    'description',
    'services',
    'content_focus',
    'target_audience',
    'brand_colors',
    'brand_fonts',
    'brand_guidelines',
    'client_notes',
    'onboarding_checklist',
    'is_billable_client',
    'contact_name',
    'contact_email',
    'contact_phone',
    'website',
    'brand_voice',
    'manager_id',
    'status',
  ];
  for (const key of keys) {
    if (input[key] !== undefined) {
      payload[key] = input[key];
    }
  }
  return payload;
}

export function pickCompanyTableFields(input: Partial<Client>) {
  const payload: Record<string, unknown> = {};
  if (input.name !== undefined) payload.name = input.name;
  if (input.logo_url !== undefined) payload.logo_url = input.logo_url;
  if (input.industry !== undefined) payload.industry = input.industry;
  if (input.location !== undefined) payload.location = input.location;
  if (input.description !== undefined) payload.description = input.description;
  if (input.website !== undefined) payload.website = input.website;
  if (input.target_audience !== undefined) payload.target_audience = input.target_audience;
  if (input.services !== undefined) payload.services = input.services;
  if (input.brand_colors !== undefined) payload.brand_colors = input.brand_colors;
  if (input.brand_fonts !== undefined) payload.brand_fonts = input.brand_fonts;
  if (input.brand_guidelines !== undefined) payload.brand_guidelines = input.brand_guidelines;
  if (input.client_notes !== undefined) payload.client_notes = input.client_notes;
  if (input.onboarding_checklist !== undefined) payload.onboarding_checklist = input.onboarding_checklist;
  if (input.is_billable_client !== undefined) payload.is_billable_client = input.is_billable_client;
  if (input.brand_voice !== undefined) payload.preferred_tone = input.brand_voice;
  if (input.manager_id !== undefined) payload.manager_id = input.manager_id;
  if (input.status !== undefined) payload.status = input.status;
  return payload;
}

const ALLOWED_MEDIA_EXTENSIONS =
  /\.(jpg|jpeg|png|webp|gif|svg|mp4|mov|webm|m4v|pdf|doc|docx|ppt|pptx|txt|csv|xlsx|fig|psd|ai)$/i;

export function validateMediaUpload(
  file: File,
  isDemoMode: boolean
): { valid: boolean; error?: string } {
  const isAllowedMime =
    file.type.startsWith('image/') ||
    file.type.startsWith('video/') ||
    file.type === 'application/pdf' ||
    file.type.includes('document') ||
    file.type.includes('presentation') ||
    file.type.includes('spreadsheet') ||
    file.type === 'text/plain' ||
    file.type === 'text/csv';

  if (!isAllowedMime && !ALLOWED_MEDIA_EXTENSIONS.test(file.name)) {
    return {
      valid: false,
      error: `Unsupported file type for "${file.name}". Allowed: images, videos, PDF, Office docs, CSV, and design files.`,
    };
  }

  const maxBytes = isDemoMode ? 4 * 1024 * 1024 : 50 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: isDemoMode
        ? `"${file.name}" exceeds the 4 MB browser preview limit. Configure Supabase Storage for files up to 50 MB.`
        : `"${file.name}" exceeds the 50 MB upload limit.`,
    };
  }

  return { valid: true };
}

export function inferMediaKind(file: File, preferredKind?: MediaAssetKind): MediaAssetKind {
  if (preferredKind) return preferredKind;
  if (file.type.startsWith('video/')) return 'video';
  if (
    file.type === 'application/pdf' ||
    /\.(pdf|doc|docx|ppt|pptx|txt|csv|xlsx)$/i.test(file.name)
  ) {
    return 'document';
  }
  if (/\.(svg|fig|psd|ai)$/i.test(file.name)) return 'design';
  return 'image';
}

export function safeLocalStorageSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
