export type SocialPlatform =
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'x'
  | 'pinterest'
  | 'tiktok'
  | 'youtube';

export type PostStatus =
  | 'draft'
  | 'internal_review'
  | 'pending_approval'
  | 'changes_requested'
  | 'rejected'
  | 'approved'
  | 'ready_to_publish'
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'cancelled';

export type ContentFormat =
  | 'feed_post'
  | 'carousel'
  | 'reel'
  | 'story'
  | 'short_video'
  | 'document'
  | 'text';

export type ConnectionStatus = 'connected' | 'disconnected' | 'expired' | 'demo';
export type TeamRole = 'super_admin' | 'company_manager' | 'team_member' | 'client';
export type TeamAccountStatus = 'active' | 'invited' | 'deactivated';
export type CampaignStatus = 'planned' | 'active' | 'paused' | 'completed';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type SupportStatus = 'open' | 'in_progress' | 'resolved';
export type SupportPriority = 'low' | 'medium' | 'high' | 'urgent';
export type InvoiceStatus = 'paid' | 'pending' | 'overdue' | 'cancelled';
export type DateRangePreset = '7d' | '30d' | '90d' | '12m';

export type NavRoute =
  | 'dashboard'
  | 'client-portal'
  | 'clients'
  | 'company-management'
  | 'planner'
  | 'create-post'
  | 'scheduled-posts'
  | 'social-accounts'
  | 'content-library'
  | 'campaigns'
  | 'approvals'
  | 'ai-studio'
  | 'team'
  | 'tasks'
  | 'task-calendar'
  | 'analytics'
  | 'reports'
  | 'super-admin'
  | 'user-management'
  | 'notifications'
  | 'security'
  | 'billing'
  | 'settings';

export interface UserProfile {
  id: string;
  email: string;
  username?: string | null;
  full_name: string;
  avatar_url?: string | null;
  job_title?: string | null;
  timezone: string;
  created_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  plan: string;
  enable_billing?: boolean;
  created_at: string;
}

export interface OnboardingChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  completed_at?: string | null;
  completed_by?: string | null;
}

export interface CompanyCommunicationItem {
  id: string;
  workspace_id: string;
  company_id: string;
  author_id?: string | null;
  author_name: string;
  author_role: string;
  visibility: 'internal' | 'client';
  message: string;
  created_at: string;
}

export interface CompanyBrandProfile {
  company_id: string;
  industry: string;
  location: string;
  description: string;
  services: string[];
  content_focus: string[];
  target_audience: string;
  preferred_tone: string;
  brand_colors: string[];
  brand_fonts?: string[];
  brand_guidelines?: string;
  ai_system_instructions: string;
  compliance_rules: string[];
  updated_at: string;
}

export interface Client {
  id: string;
  workspace_id: string;
  name: string;
  logo_url?: string | null;
  industry: string;
  location?: string | null;
  description?: string | null;
  services?: string[];
  content_focus?: string[];
  target_audience?: string | null;
  brand_colors?: string[];
  brand_fonts?: string[];
  brand_guidelines?: string | null;
  client_notes?: string | null;
  onboarding_checklist?: OnboardingChecklistItem[];
  is_billable_client?: boolean;
  contact_name: string;
  contact_email: string;
  contact_phone?: string | null;
  website?: string | null;
  brand_voice?: string | null;
  brand_profile?: CompanyBrandProfile;
  manager_id?: string | null;
  status: 'active' | 'inactive' | 'pending' | 'onboarding' | 'archived';
  created_at: string;
}

export type Company = Client;

export interface SocialAccount {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  platform: SocialPlatform;
  account_name: string;
  handle: string;
  avatar_url?: string | null;
  platform_account_id?: string | null;
  followers_count: number;
  connection_status: ConnectionStatus;
  oauth_configured: boolean;
  oauth_provider?: string | null;
  token_expires_at?: string | null;
  scopes?: string[];
  last_error?: string | null;
  messaging_supported: boolean;
  last_synced_at?: string | null;
  created_at: string;
}

export interface PublishingJob {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  post_id: string;
  social_account_id?: string | null;
  platforms: SocialPlatform[];
  scheduled_for: string;
  timezone: string;
  status: 'queued' | 'publishing' | 'published' | 'failed' | 'cancelled';
  idempotency_key: string;
  attempts: number;
  published_url?: string | null;
  external_post_id?: string | null;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiErrorLog {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  platform: SocialPlatform;
  action: 'oauth' | 'sync' | 'publish' | 'analytics';
  status: 'success' | 'error' | 'warning';
  message: string;
  created_at: string;
}

export interface ApprovalHistoryItem {
  id: string;
  action:
    | 'submitted'
    | 'internal_approved'
    | 'sent_to_client'
    | 'approved'
    | 'changes_requested'
    | 'rejected'
    | 'ready_to_publish'
    | 'commented';
  actor_name: string;
  actor_role?: TeamRole;
  comment?: string | null;
  version?: number;
  created_at: string;
}

export interface ContentRevision {
  id: string;
  workspace_id: string;
  post_id: string;
  version: number;
  title?: string | null;
  caption: string;
  hashtags: string[];
  media_urls: string[];
  content_format?: ContentFormat;
  author_name: string;
  author_role?: TeamRole;
  comment?: string | null;
  created_at: string;
}

export interface Post {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  campaign_id?: string | null;
  title?: string | null;
  caption: string;
  first_comment?: string | null;
  hashtags: string[];
  platforms: SocialPlatform[];
  content_format?: ContentFormat;
  media_urls: string[];
  media_type?: MediaAssetKind | 'carousel' | 'text';
  status: PostStatus;
  scheduled_at?: string | null;
  timezone?: string;
  published_at?: string | null;
  published_url?: string | null;
  external_post_id?: string | null;
  idempotency_key?: string | null;
  author_id?: string | null;
  assigned_to?: string | null;
  internal_notes?: string | null;
  client_feedback?: string | null;
  requires_client_approval?: boolean;
  submitted_by_name?: string | null;
  submitted_at?: string | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  approval_history?: ApprovalHistoryItem[];
  revisions?: ContentRevision[];
  is_demo?: boolean;
  metrics?: {
    reach: number;
    impressions: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    video_views?: number;
    profile_visits?: number;
    link_clicks?: number;
  };
  created_at: string;
  updated_at: string;
}

export interface PostTemplate {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  name: string;
  platforms: SocialPlatform[];
  content_format: ContentFormat;
  caption: string;
  hashtags: string[];
  first_comment?: string | null;
  media_urls: string[];
  created_at: string;
}

export interface MediaFolder {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  name: string;
  created_at: string;
}

export type MediaAssetKind =
  | 'image'
  | 'video'
  | 'reel'
  | 'logo'
  | 'banner'
  | 'design'
  | 'document';

export interface MediaAsset {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  folder_id?: string | null;
  name: string;
  file_url: string;
  storage_path?: string | null;
  media_type: MediaAssetKind;
  mime_type: string;
  file_size: number;
  width?: number | null;
  height?: number | null;
  tags: string[];
  created_at: string;
}

export interface SavedCaption {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  title: string;
  content: string;
  platform?: SocialPlatform | null;
  category: string;
  created_at: string;
}

export interface HashtagCollection {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  name: string;
  hashtags: string[];
  created_at: string;
}

export interface Campaign {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  name: string;
  objective: string;
  description?: string | null;
  platforms: SocialPlatform[];
  assigned_member_ids?: string[];
  budget: number;
  currency: string;
  start_date: string;
  end_date: string;
  target_audience: string;
  status: CampaignStatus;
  is_demo?: boolean;
  metrics?: {
    reach: number;
    impressions: number;
    clicks: number;
    conversions: number;
    engagement_rate: number;
  };
  created_at: string;
}

export interface AnalyticsDailyPoint {
  date: string;
  label: string;
  client_id?: string | null;
  followers: number;
  reach: number;
  impressions: number;
  engagement_rate: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  video_views?: number;
  profile_visits: number;
  link_clicks: number;
  platform: SocialPlatform | 'all';
  source?: 'connected' | 'manual' | 'demo';
  is_demo: boolean;
}

export interface MonthlyReport {
  id: string;
  workspace_id: string;
  company_id?: string | null;
  title: string;
  period_start: string;
  period_end: string;
  summary_json: {
    followers: number;
    reach: number;
    impressions: number;
    engagement_rate: number;
    published_posts: number;
    scheduled_posts: number;
    pending_approvals: number;
    approved_posts: number;
    completed_tasks: number;
    pending_tasks: number;
    data_source: 'connected' | 'manual' | 'demo';
  };
  visible_to_client: boolean;
  generated_by_name: string;
  created_at: string;
}

export interface InboxMessage {
  id: string;
  conversation_id: string;
  sender_type: 'contact' | 'team' | 'internal_note';
  sender_name: string;
  body: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  social_account_id?: string | null;
  platform: SocialPlatform;
  type: 'dm' | 'comment';
  contact_name: string;
  contact_handle: string;
  contact_avatar?: string | null;
  last_message_preview: string;
  unread_count: number;
  assigned_to?: string | null;
  status: 'open' | 'resolved';
  is_demo: boolean;
  api_messaging_enabled: boolean;
  updated_at: string;
  messages: InboxMessage[];
}

export interface TeamMember {
  id: string;
  workspace_id: string;
  user_id?: string | null;
  full_name: string;
  username?: string | null;
  email: string;
  role: TeamRole;
  avatar_url?: string | null;
  assigned_company_ids: string[];
  status: TeamAccountStatus;
  created_by_admin?: boolean;
  last_active_at?: string | null;
  created_at: string;
}

export interface TaskComment {
  id: string;
  task_id: string;
  author_id?: string | null;
  author_name: string;
  body: string;
  created_at: string;
}

export interface TaskAttachment {
  id: string;
  task_id: string;
  name: string;
  url: string;
  mime_type?: string;
  file_size?: number;
  created_at: string;
}

export interface TaskActivityItem {
  id: string;
  task_id: string;
  actor_name: string;
  action: string;
  created_at: string;
}

export interface TeamTask {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  title: string;
  description?: string | null;
  assigned_to?: string | null;
  assigned_by?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  comments: TaskComment[];
  attachments: TaskAttachment[];
  activity: TaskActivityItem[];
  created_at: string;
}

export interface ActivityLog {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_label: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  workspace_id: string;
  client_id?: string | null;
  task_id?: string | null;
  post_id?: string | null;
  invoice_id?: string | null;
  route?: NavRoute | null;
  title: string;
  description: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  created_at: string;
}

export interface SupportRequest {
  id: string;
  workspace_id: string;
  company_id?: string | null;
  submitted_by_id?: string | null;
  submitted_by_name: string;
  subject: string;
  description: string;
  priority: SupportPriority;
  status: SupportStatus;
  admin_response?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Announcement {
  id: string;
  workspace_id: string;
  company_id?: string | null;
  title: string;
  message: string;
  priority: SupportPriority;
  created_by_name: string;
  created_at: string;
}

export interface PaymentTransaction {
  id: string;
  workspace_id: string;
  invoice_id: string;
  amount: number;
  currency: string;
  method: string;
  reference?: string | null;
  notes?: string | null;
  paid_at: string;
}

export interface InvoiceRecord {
  id: string;
  workspace_id: string;
  company_id: string;
  invoice_number: string;
  amount: number;
  currency: string;
  issue_date: string;
  due_date: string;
  status: InvoiceStatus;
  notes?: string | null;
  paid_at?: string | null;
  last_reminder_sent_at?: string | null;
  payments?: PaymentTransaction[];
  created_at: string;
}

export interface AIConversation {
  id: string;
  workspace_id: string;
  company_id: string;
  title: string;
  messages: AIMessage[];
  created_at: string;
  updated_at: string;
}

export interface AIMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  quick_action?: string | null;
  created_at: string;
}

export interface SavedContentIdea {
  id: string;
  workspace_id: string;
  company_id: string;
  title: string;
  content: string;
  category: string;
  platform?: SocialPlatform | null;
  created_at: string;
}

export interface AIStudioRequest {
  topic: string;
  platform: SocialPlatform;
  count: number;
  companyProfile: {
    name: string;
    industry: string;
    location?: string | null;
    description?: string | null;
    services?: string[];
    contentFocus?: string[];
    targetAudience?: string | null;
    tone?: string | null;
    complianceRules?: string[];
  };
}
