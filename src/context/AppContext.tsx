import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, apiUploadFormData, getAuthToken, setAuthToken } from '../lib/apiClient';
import {
  createFirebaseEmailAccount,
  isFirebaseClientConfigured,
  signInWithFirebaseEmail,
  signInWithFirebaseGoogle,
  signOutFirebaseClient,
} from '../lib/firebaseClient';
import {
  buildBrandProfileForCompany,
  inferMediaKind,
  normalizeRole,
  routeFromPathname,
  validateMediaUpload,
} from '../lib/workspaceHelpers';
import type {
  AIConversation,
  AIMessage,
  ActivityLog,
  AnalyticsDailyPoint,
  Announcement,
  ApiErrorLog,
  AppNotification,
  Campaign,
  Client,
  CompanyCommunicationItem,
  ContentFormat,
  Conversation,
  DateRangePreset,
  HashtagCollection,
  InvoiceRecord,
  InvoiceStatus,
  MediaAsset,
  MediaAssetKind,
  MediaFolder,
  MonthlyReport,
  NavRoute,
  PaymentTransaction,
  Post,
  PostTemplate,
  PublishingJob,
  SavedCaption,
  SavedContentIdea,
  SocialAccount,
  SocialPlatform,
  SupportPriority,
  SupportRequest,
  SupportStatus,
  TaskAttachment,
  TaskStatus,
  TeamMember,
  TeamRole,
  TeamTask,
  UserProfile,
  Workspace,
} from '../types';

export { normalizeRole } from '../lib/workspaceHelpers';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'error';
}

export interface TaskFilterPrefill {
  memberId?: string;
  status?: TaskStatus | 'all';
}

export interface PostDraftPrefill {
  id?: string;
  title?: string;
  caption?: string;
  hashtags?: string[];
  platforms?: SocialPlatform[];
  content_format?: ContentFormat;
  scheduled_at?: string;
  timezone?: string;
  client_id?: string | null;
  campaign_id?: string | null;
  media_urls?: string[];
  media_type?: MediaAssetKind | 'carousel' | 'text';
  first_comment?: string;
  assigned_to?: string | null;
  internal_notes?: string | null;
  requires_client_approval?: boolean;
}

export type ApprovalReviewDecision =
  | 'internal_approved'
  | 'sent_to_client'
  | 'approved'
  | 'changes_requested'
  | 'rejected'
  | 'ready_to_publish';

interface PersistedData {
  workspaces: Workspace[];
  clients: Client[];
  companyCommunications: CompanyCommunicationItem[];
  socialAccounts: SocialAccount[];
  posts: Post[];
  postTemplates: PostTemplate[];
  publishingJobs: PublishingJob[];
  apiErrorLogs: ApiErrorLog[];
  mediaFolders: MediaFolder[];
  mediaAssets: MediaAsset[];
  savedCaptions: SavedCaption[];
  hashtagCollections: HashtagCollection[];
  campaigns: Campaign[];
  analyticsSeries: AnalyticsDailyPoint[];
  monthlyReports: MonthlyReport[];
  conversations: Conversation[];
  teamMembers: TeamMember[];
  tasks: TeamTask[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];
  supportRequests: SupportRequest[];
  announcements: Announcement[];
  aiConversations: AIConversation[];
  savedContentIdeas: SavedContentIdea[];
  invoices: InvoiceRecord[];
  userProfile: UserProfile;
}

const EMPTY_WORKSPACE: Workspace = {
  id: 'ws-default',
  name: 'PLANNER Workspace',
  slug: 'planner-workspace',
  owner_id: '',
  plan: 'Agency Operations',
  enable_billing: false,
  created_at: new Date().toISOString(),
};

const EMPTY_USER: UserProfile = {
  id: '',
  email: '',
  full_name: '',
  job_title: '',
  timezone: 'UTC',
  created_at: new Date().toISOString(),
};

function createEmptyState(): PersistedData {
  return {
    workspaces: [EMPTY_WORKSPACE],
    clients: [],
    companyCommunications: [],
    socialAccounts: [],
    posts: [],
    postTemplates: [],
    publishingJobs: [],
    apiErrorLogs: [],
    mediaFolders: [],
    mediaAssets: [],
    savedCaptions: [],
    hashtagCollections: [],
    campaigns: [],
    analyticsSeries: [],
    monthlyReports: [],
    conversations: [],
    teamMembers: [],
    tasks: [],
    notifications: [],
    activityLogs: [],
    supportRequests: [],
    announcements: [],
    aiConversations: [],
    savedContentIdeas: [],
    invoices: [],
    userProfile: EMPTY_USER,
  };
}

interface BootstrapResponse {
  user: UserProfile & {
    role?: TeamRole;
    assigned_company_ids?: string[];
    status?: 'active' | 'invited' | 'deactivated';
    workspace_id?: string;
  };
  workspaces: Workspace[];
  clients: Client[];
  companyCommunications: CompanyCommunicationItem[];
  socialAccounts: SocialAccount[];
  mediaFolders: MediaFolder[];
  mediaAssets: MediaAsset[];
  savedCaptions: SavedCaption[];
  hashtagCollections: HashtagCollection[];
  campaigns: Campaign[];
  posts: Post[];
  postTemplates: PostTemplate[];
  publishingJobs: PublishingJob[];
  apiLogs: ApiErrorLog[];
  analyticsSeries: AnalyticsDailyPoint[];
  monthlyReports: MonthlyReport[];
  teamMembers: TeamMember[];
  tasks: TeamTask[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];
  supportRequests: SupportRequest[];
  announcements: Announcement[];
  savedContentIdeas: SavedContentIdea[];
  invoices: InvoiceRecord[];
}

interface AppContextValue {
  // Auth & Session
  isAuthenticated: boolean;
  authLoading: boolean;
  needsSuperAdminSetup: boolean;
  isDemoMode: boolean;
  isPasswordRecovery: boolean;
  user: UserProfile;
  setupSuperAdmin: (input: {
    email: string;
    password: string;
    confirmPassword: string;
    full_name?: string;
    username?: string;
  }) => Promise<{ error?: string }>;
  signIn: (emailOrUsername: string, password: string) => Promise<{ error?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signUp: (fullName: string, email: string, password: string) => Promise<{ error?: string; message?: string }>;
  requestPasswordReset: (email: string) => Promise<{ error?: string; resetTokenPreview?: string }>;
  completePasswordReset: (newPassword: string, resetToken?: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>;

  // Navigation & Filters
  activeRoute: NavRoute;
  navigate: (route: NavRoute, prefill?: PostDraftPrefill) => void;
  postDraftPrefill: PostDraftPrefill | null;
  clearPostDraftPrefill: () => void;
  taskFilterPrefill: TaskFilterPrefill | null;
  navigateToTasks: (filter?: TaskFilterPrefill) => void;
  clearTaskFilterPrefill: () => void;
  viewAsClientId: string | null;
  enterClientPreview: (companyId: string) => void;
  exitClientPreview: () => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  dateRange: DateRangePreset;
  setDateRange: (range: DateRangePreset) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;

  // Workspaces & Companies
  workspaces: Workspace[];
  activeWorkspaceId: string;
  activeWorkspace: Workspace;
  setActiveWorkspaceId: (id: string) => void;
  createWorkspace: (name: string) => Promise<void>;
  updateWorkspaceName: (id: string, name: string) => Promise<void>;
  toggleBillingModule: (enabled: boolean) => Promise<void>;

  clients: Client[];
  allClients: Client[];
  activeClientId: string | 'all';
  setActiveClientId: (id: string | 'all') => void;
  selectedClientDetailId: string | null;
  setSelectedClientDetailId: (id: string | null) => void;
  addClient: (input: Omit<Client, 'id' | 'workspace_id' | 'created_at'>) => Promise<Client>;
  updateClient: (id: string, updates: Partial<Client>) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;
  companyCommunications: CompanyCommunicationItem[];
  addCompanyCommunication: (companyId: string, message: string, visibility?: 'internal' | 'client') => Promise<void>;
  toggleOnboardingChecklistItem: (companyId: string, itemId: string) => Promise<void>;
  addOnboardingChecklistItem: (companyId: string, label: string) => Promise<void>;

  // Social Accounts, OAuth, API Logs & Scheduler
  socialAccounts: SocialAccount[];
  addSocialAccount: (input: Omit<SocialAccount, 'id' | 'workspace_id' | 'created_at'>) => Promise<void>;
  updateSocialAccount: (id: string, updates: Partial<SocialAccount>) => Promise<void>;
  syncSocialAccount: (id: string) => Promise<void>;
  deleteSocialAccount: (id: string) => Promise<void>;
  apiErrorLogs: ApiErrorLog[];
  logApiEvent: (input: Omit<ApiErrorLog, 'id' | 'workspace_id' | 'created_at'>) => Promise<void>;
  publishingJobs: PublishingJob[];
  queuePostForPublishing: (postId: string, scheduledAt: string, timezone?: string) => Promise<void>;
  publishPostNow: (postId: string) => Promise<{ ok: boolean; error?: string }>;
  cancelPublishingJob: (jobId: string) => Promise<void>;
  retryPublishingJob: (jobId: string) => Promise<void>;
  runDuePublishingJobs: () => Promise<number>;

  // Posts, Planner & Templates
  posts: Post[];
  allWorkspacePosts: Post[];
  postTemplates: PostTemplate[];
  savePost: (input: Partial<Post> & { caption: string; platforms: SocialPlatform[] }) => Promise<Post>;
  updatePost: (id: string, updates: Partial<Post>) => Promise<void>;
  duplicatePost: (id: string) => Promise<Post | null>;
  reschedulePost: (id: string, scheduledAt: string, timezone?: string) => Promise<void>;
  submitPostForApproval: (
    id: string,
    comment?: string,
    stage?: 'internal_review' | 'pending_approval'
  ) => Promise<void>;
  reviewPostApproval: (id: string, decision: ApprovalReviewDecision, comment?: string) => Promise<void>;
  deletePost: (id: string) => Promise<void>;
  savePostTemplate: (input: Omit<PostTemplate, 'id' | 'workspace_id' | 'created_at'>) => Promise<void>;
  deletePostTemplate: (id: string) => Promise<void>;

  // Content Library
  mediaFolders: MediaFolder[];
  mediaAssets: MediaAsset[];
  savedCaptions: SavedCaption[];
  hashtagCollections: HashtagCollection[];
  createFolder: (name: string, clientId?: string | null) => Promise<void>;
  renameMediaFolder: (id: string, name: string) => Promise<void>;
  deleteMediaFolder: (id: string) => Promise<void>;
  uploadMediaFile: (
    file: File,
    folderId?: string | null,
    clientId?: string | null,
    preferredKind?: MediaAssetKind
  ) => Promise<MediaAsset>;
  renameMediaAsset: (id: string, name: string) => Promise<void>;
  moveMediaAsset: (id: string, folderId: string | null) => Promise<void>;
  deleteMediaAsset: (id: string) => Promise<void>;
  saveCaptionToLibrary: (input: Omit<SavedCaption, 'id' | 'workspace_id' | 'created_at'>) => Promise<void>;
  deleteSavedCaption: (id: string) => Promise<void>;
  saveHashtagCollection: (input: Omit<HashtagCollection, 'id' | 'workspace_id' | 'created_at'>) => Promise<void>;
  deleteHashtagCollection: (id: string) => Promise<void>;

  // AI Content Ideas
  aiConversations: AIConversation[];
  savedContentIdeas: SavedContentIdea[];
  createAIConversation: (companyId: string, title?: string) => AIConversation;
  appendAIMessages: (conversationId: string, messages: Omit<AIMessage, 'id' | 'conversation_id' | 'created_at'>[]) => Promise<void>;
  deleteAIConversation: (id: string) => Promise<void>;
  saveContentIdea: (input: Omit<SavedContentIdea, 'id' | 'workspace_id' | 'created_at'>) => Promise<void>;
  deleteContentIdea: (id: string) => Promise<void>;

  // Campaigns
  campaigns: Campaign[];
  addCampaign: (input: Omit<Campaign, 'id' | 'workspace_id' | 'created_at'>) => Promise<void>;
  updateCampaign: (id: string, updates: Partial<Campaign>) => Promise<void>;
  deleteCampaign: (id: string) => Promise<void>;

  // Analytics & Reports
  analyticsSeries: AnalyticsDailyPoint[];
  recordManualAnalytics: (point: Omit<AnalyticsDailyPoint, 'label' | 'is_demo' | 'source'>) => Promise<void>;
  refreshSocialAnalytics: (accountId?: string) => Promise<void>;
  monthlyReports: MonthlyReport[];
  generateMonthlyReport: (input: Omit<MonthlyReport, 'id' | 'workspace_id' | 'generated_by_name' | 'created_at'>) => Promise<MonthlyReport>;

  // Inbox
  conversations: Conversation[];
  addConversationNoteOrReply: (
    conversationId: string,
    body: string,
    senderType: 'internal_note' | 'team'
  ) => Promise<void>;
  assignConversation: (conversationId: string, memberId: string | null) => Promise<void>;
  toggleConversationResolved: (conversationId: string) => Promise<void>;

  // Team & RBAC
  teamMembers: TeamMember[];
  currentTeamMember: TeamMember | null;
  currentRole: TeamRole;
  isSuperAdmin: boolean;
  canManageCompany: boolean;
  canEditContent: boolean;
  canApproveAsClient: boolean;
  isClientPortal: boolean;
  isDeactivated: boolean;
  inviteTeamMember: (
    fullName: string,
    email: string,
    role: TeamRole,
    assignedCompanyIds?: string[],
    avatarUrl?: string | null,
    initialPassword?: string
  ) => Promise<{ error?: string }>;
  updateTeamMember: (
    id: string,
    updates: Partial<Pick<TeamMember, 'full_name' | 'email' | 'role' | 'assigned_company_ids' | 'status' | 'avatar_url'>> & {
      password?: string;
    }
  ) => Promise<{ error?: string }>;
  updateTeamMemberRole: (id: string, role: TeamRole) => Promise<void>;
  removeTeamMember: (id: string) => Promise<void>;

  // Support Centre & Announcements
  supportRequests: SupportRequest[];
  submitSupportRequest: (input: {
    subject: string;
    description: string;
    company_id?: string | null;
    priority: SupportPriority;
  }) => Promise<void>;
  updateSupportRequest: (
    id: string,
    updates: { status?: SupportStatus; admin_response?: string }
  ) => Promise<void>;
  announcements: Announcement[];
  createAnnouncement: (input: {
    title: string;
    message: string;
    company_id?: string | null;
    priority: SupportPriority;
  }) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;

  tasks: TeamTask[];
  allWorkspaceTasks: TeamTask[];
  addTask: (
    input: Omit<TeamTask, 'id' | 'workspace_id' | 'created_at' | 'comments' | 'attachments' | 'activity'> & {
      attachments?: TaskAttachment[];
    }
  ) => Promise<TeamTask>;
  updateTask: (id: string, updates: Partial<TeamTask>) => Promise<void>;
  addTaskComment: (taskId: string, body: string) => Promise<void>;
  addTaskAttachment: (taskId: string, attachment: Omit<TaskAttachment, 'id' | 'task_id' | 'created_at'>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  // Notifications & Activity
  notifications: AppNotification[];
  pushNotification: (input: Omit<AppNotification, 'id' | 'workspace_id' | 'read' | 'created_at'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  activityLogs: ActivityLog[];

  // Optional Billing & Invoices
  invoices: InvoiceRecord[];
  addInvoice: (input: Omit<InvoiceRecord, 'id' | 'workspace_id' | 'created_at'>) => Promise<void>;
  updateInvoiceStatus: (id: string, status: InvoiceStatus) => Promise<void>;
  addInvoicePayment: (
    invoiceId: string,
    input: Omit<PaymentTransaction, 'id' | 'workspace_id' | 'invoice_id'>
  ) => Promise<void>;
  sendInvoiceReminder: (invoiceId: string) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;

  // Backup / Recovery
  exportWorkspaceBackup: () => string;
  restoreWorkspaceBackup: (jsonText: string) => { ok: boolean; error?: string };

  // Toasts
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<PersistedData>(createEmptyState);
  const [authUserMeta, setAuthUserMeta] = useState<{
    role: TeamRole;
    assigned_company_ids: string[];
    status: 'active' | 'invited' | 'deactivated';
    workspace_id: string;
  } | null>(null);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [needsSuperAdminSetup, setNeedsSuperAdminSetup] = useState<boolean>(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [activeRoute, setActiveRoute] = useState<NavRoute>(() =>
    typeof window !== 'undefined' ? routeFromPathname(window.location.pathname) : 'dashboard'
  );
  const [postDraftPrefill, setPostDraftPrefill] = useState<PostDraftPrefill | null>(null);
  const [taskFilterPrefill, setTaskFilterPrefill] = useState<TaskFilterPrefill | null>(null);
  const [viewAsClientId, setViewAsClientId] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [dateRange, setDateRange] = useState<DateRangePreset>('30d');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('ws-atelier-main');
  const [activeClientId, setActiveClientId] = useState<string | 'all'>('all');
  const [selectedClientDetailId, setSelectedClientDetailId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const hydrateFromServer = useCallback(async () => {
    const payload = await apiRequest<BootstrapResponse>('/api/bootstrap');
    const normalizedRole = normalizeRole(payload.user.role);
    const assignedIds = payload.user.assigned_company_ids ?? [];

    setAuthUserMeta({
      role: normalizedRole,
      assigned_company_ids: assignedIds,
      status: payload.user.status ?? 'active',
      workspace_id: payload.user.workspace_id || payload.workspaces[0]?.id || 'ws-atelier-main',
    });

    setData({
      workspaces: payload.workspaces.length ? payload.workspaces : [EMPTY_WORKSPACE],
      clients: payload.clients,
      companyCommunications: payload.companyCommunications,
      socialAccounts: payload.socialAccounts,
      mediaFolders: payload.mediaFolders,
      mediaAssets: payload.mediaAssets,
      savedCaptions: payload.savedCaptions,
      hashtagCollections: payload.hashtagCollections,
      campaigns: payload.campaigns,
      posts: payload.posts,
      postTemplates: payload.postTemplates,
      publishingJobs: payload.publishingJobs,
      apiErrorLogs: payload.apiLogs,
      analyticsSeries: payload.analyticsSeries,
      monthlyReports: payload.monthlyReports,
      conversations: [],
      teamMembers: payload.teamMembers.map((m) => ({ ...m, role: normalizeRole(m.role) })),
      tasks: payload.tasks,
      notifications: payload.notifications,
      activityLogs: payload.activityLogs,
      supportRequests: payload.supportRequests,
      announcements: payload.announcements,
      aiConversations: [],
      savedContentIdeas: payload.savedContentIdeas,
      invoices: payload.invoices,
      userProfile: {
        id: payload.user.id,
        email: payload.user.email,
        username: payload.user.username ?? null,
        full_name: payload.user.full_name,
        job_title: payload.user.job_title ?? null,
        avatar_url: payload.user.avatar_url ?? null,
        timezone: payload.user.timezone || 'UTC',
        created_at: payload.user.created_at || new Date().toISOString(),
      },
    });

    const wsId = payload.workspaces[0]?.id || 'ws-atelier-main';
    setActiveWorkspaceId(wsId);

    if (normalizedRole === 'client') {
      setActiveClientId(payload.clients[0]?.id ?? 'all');
      setActiveRoute('client-portal');
    } else if (
      normalizedRole !== 'super_admin' &&
      assignedIds.length === 1 &&
      payload.clients.some((c) => c.id === assignedIds[0])
    ) {
      setActiveClientId(assignedIds[0]);
    }

    setNeedsSuperAdminSetup(false);
    setIsAuthenticated(true);
  }, []);

  const refreshSetupStatus = useCallback(async () => {
    try {
      const status = await apiRequest<{ needsSetup: boolean }>('/api/auth/setup-status');
      setNeedsSuperAdminSetup(Boolean(status.needsSetup));
    } catch {
      setNeedsSuperAdminSetup(false);
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      void refreshSetupStatus().finally(() => {
        setAuthLoading(false);
      });
      return;
    }

    hydrateFromServer()
      .catch(async () => {
        setAuthToken(null);
        setIsAuthenticated(false);
        await refreshSetupStatus();
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, [hydrateFromServer, refreshSetupStatus]);

  const setupSuperAdmin = async (input: {
    email: string;
    password: string;
    confirmPassword: string;
    full_name?: string;
    username?: string;
  }): Promise<{ error?: string }> => {
    try {
      const cleanEmail = input.email.trim().toLowerCase();
      let firebaseIdToken: string | undefined;

      if (isFirebaseClientConfigured) {
        try {
          const fb = await createFirebaseEmailAccount(
            cleanEmail,
            input.password,
            input.full_name?.trim() || 'Manvi'
          );
          firebaseIdToken = fb.idToken;
        } catch (fbErr) {
          const msg = fbErr instanceof Error ? fbErr.message : '';
          // If Firebase user already exists (e.g., prior Google OAuth), backend Admin SDK updates password cleanly
          if (msg !== 'FIREBASE_EMAIL_EXISTS' && !msg.includes('auth/')) {
            return { error: msg || 'Failed to store credentials in Firebase Authentication.' };
          }
        }
      }

      const res = await apiRequest<{ token: string }>('/api/auth/setup-super-admin', {
        method: 'POST',
        body: {
          email: cleanEmail,
          password: input.password,
          confirmPassword: input.confirmPassword,
          full_name: input.full_name?.trim() || 'Manvi',
          username: input.username?.trim() || 'manvi_admin',
          ...(firebaseIdToken ? { firebaseIdToken } : {}),
        },
      });

      if (isFirebaseClientConfigured && !firebaseIdToken) {
        await signInWithFirebaseEmail(cleanEmail, input.password).catch(() => undefined);
      }

      setAuthToken(res.token);
      setNeedsSuperAdminSetup(false);
      setActiveRoute('dashboard');
      await hydrateFromServer();
      pushToast(
        'Super Admin Account Created',
        'Welcome to PLANNER, Manvi.',
        'success'
      );
      return {};
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Unable to complete Super Admin setup.',
      };
    }
  };

  const signIn = async (emailOrUsername: string, password: string): Promise<{ error?: string }> => {
    try {
      const identifier = emailOrUsername.trim();
      const res = await apiRequest<{ token: string }>('/api/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      if (isFirebaseClientConfigured && identifier.includes('@')) {
        await signInWithFirebaseEmail(identifier, password).catch(() => undefined);
      }
      setAuthToken(res.token);
      await hydrateFromServer();
      pushToast('Signed in', 'Workspace synchronized with MongoDB.', 'success');
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unable to sign in.' };
    }
  };

  const signInWithGoogle = async (): Promise<{ error?: string }> => {
    try {
      const { idToken } = await signInWithFirebaseGoogle();
      const res = await apiRequest<{ token: string }>('/api/auth/firebase', {
        method: 'POST',
        body: { idToken, workspaceId: activeWorkspaceId },
      });
      setAuthToken(res.token);
      await hydrateFromServer();
      pushToast('Signed in with Google', 'Authenticated via Firebase Admin & synced with MongoDB.', 'success');
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Google sign-in failed.' };
    }
  };

  const signUp = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<{ error?: string; message?: string }> => {
    try {
      const res = await apiRequest<{ token: string }>('/api/auth/register', {
        method: 'POST',
        body: { full_name: fullName.trim(), email: email.trim(), password },
      });
      setAuthToken(res.token);
      await hydrateFromServer();
      pushToast('Account Activated', 'Welcome to PLANNER.', 'success');
      return { message: 'Invited account activated and signed in.' };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Account activation failed.' };
    }
  };

  const requestPasswordReset = async (email: string) => {
    try {
      const res = await apiRequest<{ message: string; reset_token_preview?: string }>(
        '/api/auth/forgot-password',
        { method: 'POST', body: { email: email.trim() } }
      );
      return { resetTokenPreview: res.reset_token_preview };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Reset request failed.' };
    }
  };

  const completePasswordReset = async (newPassword: string, resetToken?: string) => {
    try {
      if (resetToken) {
        await apiRequest('/api/auth/reset-password', {
          method: 'POST',
          body: { token: resetToken, password: newPassword },
        });
        setIsPasswordRecovery(false);
        return {};
      }
      if (!isAuthenticated) {
        return { error: 'Reset token is required.' };
      }
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: { password: newPassword },
      });
      pushToast('Password updated', 'Your login password has been changed.', 'success');
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Password update failed.' };
    }
  };

  const signOut = async () => {
    await signOutFirebaseClient();
    setAuthToken(null);
    setIsAuthenticated(false);
    setAuthUserMeta(null);
    setViewAsClientId(null);
    setActiveClientId('all');
    setActiveRoute('dashboard');
    setData(createEmptyState());
  };

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: updates,
      });
      setData((prev) => ({ ...prev, userProfile: { ...prev.userProfile, ...res.user } }));
      pushToast('Profile saved', 'Your account profile was updated.', 'success');
    } catch (err) {
      pushToast('Update failed', err instanceof Error ? err.message : 'Error updating profile.', 'error');
    }
  };

  // RBAC Derived Flags
  const currentTeamMember = useMemo(
    () => data.teamMembers.find((m) => m.id === data.userProfile.id || m.email === data.userProfile.email) ?? null,
    [data.teamMembers, data.userProfile.id, data.userProfile.email]
  );

  const currentRole: TeamRole = authUserMeta?.role ?? normalizeRole(currentTeamMember?.role);
  const isDeactivated = authUserMeta?.status === 'deactivated';
  const isSuperAdmin = currentRole === 'super_admin';
  const canManageCompany = currentRole === 'super_admin' || currentRole === 'company_manager';
  const canEditContent =
    currentRole === 'super_admin' ||
    currentRole === 'company_manager' ||
    currentRole === 'team_member';
  const canApproveAsClient =
    currentRole === 'client' || currentRole === 'super_admin' || Boolean(viewAsClientId);
  const isClientPortal = currentRole === 'client' || Boolean(viewAsClientId);

  const effectiveAllowedCompanyIds = useMemo(() => {
    if (viewAsClientId) return [viewAsClientId];
    if (currentRole === 'super_admin') return null;
    return authUserMeta?.assigned_company_ids ?? [];
  }, [viewAsClientId, currentRole, authUserMeta]);

  const activeWorkspace = useMemo(
    () => data.workspaces.find((w) => w.id === activeWorkspaceId) ?? data.workspaces[0] ?? EMPTY_WORKSPACE,
    [data.workspaces, activeWorkspaceId]
  );

  const visibleClients = useMemo(() => {
    const wsClients = data.clients.filter((c) => c.workspace_id === activeWorkspace.id);
    if (!effectiveAllowedCompanyIds) return wsClients;
    return wsClients.filter((c) => effectiveAllowedCompanyIds.includes(c.id));
  }, [data.clients, activeWorkspace.id, effectiveAllowedCompanyIds]);

  const companyMatchesScope = useCallback(
    (companyId?: string | null) => {
      if (effectiveAllowedCompanyIds && (!companyId || !effectiveAllowedCompanyIds.includes(companyId))) {
        return false;
      }
      if (activeClientId !== 'all' && companyId !== activeClientId) return false;
      return true;
    },
    [effectiveAllowedCompanyIds, activeClientId]
  );

  const allWorkspacePosts = useMemo(
    () =>
      data.posts.filter((p) =>
        effectiveAllowedCompanyIds ? Boolean(p.client_id && effectiveAllowedCompanyIds.includes(p.client_id)) : true
      ),
    [data.posts, effectiveAllowedCompanyIds]
  );

  const posts = useMemo(
    () => allWorkspacePosts.filter((p) => companyMatchesScope(p.client_id)),
    [allWorkspacePosts, companyMatchesScope]
  );

  const socialAccounts = useMemo(
    () => data.socialAccounts.filter((a) => companyMatchesScope(a.client_id)),
    [data.socialAccounts, companyMatchesScope]
  );

  const mediaFolders = useMemo(
    () => data.mediaFolders.filter((f) => companyMatchesScope(f.client_id)),
    [data.mediaFolders, companyMatchesScope]
  );

  const mediaAssets = useMemo(
    () => data.mediaAssets.filter((m) => companyMatchesScope(m.client_id)),
    [data.mediaAssets, companyMatchesScope]
  );

  const savedCaptions = useMemo(
    () => data.savedCaptions.filter((c) => companyMatchesScope(c.client_id)),
    [data.savedCaptions, companyMatchesScope]
  );

  const hashtagCollections = useMemo(
    () => data.hashtagCollections.filter((h) => companyMatchesScope(h.client_id)),
    [data.hashtagCollections, companyMatchesScope]
  );

  const campaigns = useMemo(
    () => data.campaigns.filter((c) => companyMatchesScope(c.client_id)),
    [data.campaigns, companyMatchesScope]
  );

  const analyticsSeries = useMemo(
    () => data.analyticsSeries.filter((p) => companyMatchesScope(p.client_id)),
    [data.analyticsSeries, companyMatchesScope]
  );

  const allWorkspaceTasks = useMemo(
    () =>
      data.tasks.filter((t) =>
        effectiveAllowedCompanyIds ? Boolean(t.client_id && effectiveAllowedCompanyIds.includes(t.client_id)) : true
      ),
    [data.tasks, effectiveAllowedCompanyIds]
  );

  const tasks = useMemo(
    () => allWorkspaceTasks.filter((t) => companyMatchesScope(t.client_id)),
    [allWorkspaceTasks, companyMatchesScope]
  );

  const invoices = useMemo(
    () => data.invoices.filter((i) => companyMatchesScope(i.company_id)),
    [data.invoices, companyMatchesScope]
  );

  const companyCommunications = useMemo(
    () =>
      data.companyCommunications.filter(
        (c) => companyMatchesScope(c.company_id) && (!isClientPortal || c.visibility === 'client')
      ),
    [data.companyCommunications, companyMatchesScope, isClientPortal]
  );

  const monthlyReports = useMemo(
    () =>
      data.monthlyReports.filter(
        (r) =>
          (!isClientPortal || r.visible_to_client) &&
          (activeClientId === 'all' ? true : r.company_id === activeClientId || r.company_id === null)
      ),
    [data.monthlyReports, isClientPortal, activeClientId]
  );

  const notifications = useMemo(
    () =>
      data.notifications.filter((n) =>
        activeClientId === 'all' ? true : !n.client_id || n.client_id === activeClientId
      ),
    [data.notifications, activeClientId]
  );

  const activityLogs = useMemo(
    () =>
      data.activityLogs.filter((l) =>
        activeClientId === 'all' ? true : !l.client_id || l.client_id === activeClientId
      ),
    [data.activityLogs, activeClientId]
  );

  const navigate = (route: NavRoute, prefill?: PostDraftPrefill) => {
    if (route === 'super-admin' && !isSuperAdmin) {
      pushToast('Restricted Area', 'Super Admin Portal is limited to administrators.', 'error');
      return;
    }
    if (prefill) setPostDraftPrefill(prefill);
    setActiveRoute(route);
  };

  const navigateToTasks = (filter?: TaskFilterPrefill) => {
    setTaskFilterPrefill(filter ?? null);
    setActiveRoute('tasks');
  };

  const enterClientPreview = (companyId: string) => {
    setViewAsClientId(companyId);
    setActiveClientId(companyId);
    setActiveRoute('client-portal');
  };

  const exitClientPreview = () => {
    setViewAsClientId(null);
    setActiveClientId('all');
    setActiveRoute('dashboard');
  };

  // -------------------- WORKSPACE MUTATIONS --------------------
  const createWorkspace = async (name: string) => {
    await updateWorkspaceName(activeWorkspace.id, name);
  };

  const updateWorkspaceName = async (_id: string, name: string) => {
    const res = await apiRequest<{ workspace: Workspace }>('/api/workspace', {
      method: 'PATCH',
      body: { name },
    });
    setData((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) => (w.id === res.workspace.id ? res.workspace : w)),
    }));
  };

  const toggleBillingModule = async (enabled: boolean) => {
    const res = await apiRequest<{ workspace: Workspace }>('/api/workspace', {
      method: 'PATCH',
      body: { enable_billing: enabled },
    });
    setData((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) => (w.id === res.workspace.id ? res.workspace : w)),
    }));
  };

  // -------------------- COMPANIES / CLIENTS --------------------
  const addClient = async (input: Omit<Client, 'id' | 'workspace_id' | 'created_at'>): Promise<Client> => {
    const payload = {
      ...input,
      brand_profile: input.brand_profile ?? buildBrandProfileForCompany({ ...input, id: 'tmp' }),
    };
    const res = await apiRequest<{ company: Client }>('/api/companies', {
      method: 'POST',
      body: payload,
    });
    setData((prev) => ({ ...prev, clients: [...prev.clients, res.company] }));
    pushToast('Company Created', `${res.company.name} saved to MongoDB.`, 'success');
    return res.company;
  };

  const updateClient = async (id: string, updates: Partial<Client>) => {
    const res = await apiRequest<{ company: Client }>(`/api/companies/${id}`, {
      method: 'PATCH',
      body: updates,
    });
    setData((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === id ? res.company : c)),
    }));
    pushToast('Company Updated', `${res.company.name} updated.`, 'success');
  };

  const deleteClient = async (id: string) => {
    await apiRequest(`/api/companies/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, clients: prev.clients.filter((c) => c.id !== id) }));
    if (activeClientId === id) setActiveClientId('all');
    pushToast('Company Deleted', 'Company workspace removed.', 'info');
  };

  const addCompanyCommunication = async (
    companyId: string,
    message: string,
    visibility: 'internal' | 'client' = 'client'
  ) => {
    const res = await apiRequest<{ communication: CompanyCommunicationItem }>(
      `/api/companies/${companyId}/communications`,
      { method: 'POST', body: { message, visibility } }
    );
    setData((prev) => ({
      ...prev,
      companyCommunications: [res.communication, ...prev.companyCommunications],
    }));
  };

  const toggleOnboardingChecklistItem = async (companyId: string, itemId: string) => {
    const res = await apiRequest<{ company: Client }>(
      `/api/companies/${companyId}/checklist/${itemId}/toggle`,
      { method: 'PATCH' }
    );
    setData((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === companyId ? res.company : c)),
    }));
  };

  const addOnboardingChecklistItem = async (companyId: string, label: string) => {
    const res = await apiRequest<{ company: Client }>(`/api/companies/${companyId}/checklist`, {
      method: 'POST',
      body: { label },
    });
    setData((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === companyId ? res.company : c)),
    }));
  };

  // -------------------- SOCIAL ACCOUNTS --------------------
  const addSocialAccount = async (input: Omit<SocialAccount, 'id' | 'workspace_id' | 'created_at'>) => {
    const res = await apiRequest<{ account: SocialAccount }>('/api/social/accounts', {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({ ...prev, socialAccounts: [...prev.socialAccounts, res.account] }));
  };

  const updateSocialAccount = async (id: string, updates: Partial<SocialAccount>) => {
    const res = await apiRequest<{ account: SocialAccount }>(`/api/social/accounts/${id}`, {
      method: 'PATCH',
      body: updates,
    });
    setData((prev) => ({
      ...prev,
      socialAccounts: prev.socialAccounts.map((a) => (a.id === id ? res.account : a)),
    }));
  };

  const syncSocialAccount = async (id: string) => {
    await updateSocialAccount(id, { last_synced_at: new Date().toISOString() });
    pushToast('Account Synced', 'Connection metadata refreshed.', 'info');
  };

  const deleteSocialAccount = async (id: string) => {
    await apiRequest(`/api/social/accounts/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, socialAccounts: prev.socialAccounts.filter((a) => a.id !== id) }));
  };

  const logApiEvent = async (_input: Omit<ApiErrorLog, 'id' | 'workspace_id' | 'created_at'>) => {
    // Recorded server-side during publish / sync endpoints
  };

  const queuePostForPublishing = async (postId: string, scheduledAt: string, timezone = 'UTC') => {
    await updatePost(postId, { status: 'scheduled', scheduled_at: scheduledAt, timezone });
  };

  const publishPostNow = async (postId: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await apiRequest<{ published: boolean; message?: string }>('/api/social/publish', {
        method: 'POST',
        body: { post_id: postId },
      });
      await hydrateFromServer();
      if (!res.published) {
        return { ok: false, error: res.message || 'OAuth platform credentials not connected.' };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Publishing error.' };
    }
  };

  const cancelPublishingJob = async (jobId: string) => {
    setData((prev) => ({
      ...prev,
      publishingJobs: prev.publishingJobs.map((j) => (j.id === jobId ? { ...j, status: 'cancelled' } : j)),
    }));
  };

  const retryPublishingJob = async (jobId: string) => {
    const job = data.publishingJobs.find((j) => j.id === jobId);
    if (job) await publishPostNow(job.post_id);
  };

  const runDuePublishingJobs = async () => 0;

  // -------------------- POSTS & APPROVALS --------------------
  const savePost = async (input: Partial<Post> & { caption: string; platforms: SocialPlatform[] }): Promise<Post> => {
    const targetClientId =
      input.client_id ?? (activeClientId !== 'all' ? activeClientId : visibleClients[0]?.id ?? '');
    const res = await apiRequest<{ post: Post }>('/api/posts', {
      method: 'POST',
      body: { ...input, client_id: targetClientId },
    });
    setData((prev) => ({ ...prev, posts: [res.post, ...prev.posts] }));
    pushToast('Post Saved', 'Persisted to MongoDB.', 'success');
    return res.post;
  };

  const updatePost = async (id: string, updates: Partial<Post>) => {
    const res = await apiRequest<{ post: Post }>(`/api/posts/${id}`, {
      method: 'PATCH',
      body: updates,
    });
    setData((prev) => ({ ...prev, posts: prev.posts.map((p) => (p.id === id ? res.post : p)) }));
  };

  const duplicatePost = async (id: string): Promise<Post | null> => {
    const res = await apiRequest<{ post: Post }>(`/api/posts/${id}/duplicate`, { method: 'POST' });
    setData((prev) => ({ ...prev, posts: [res.post, ...prev.posts] }));
    pushToast('Post Duplicated', 'Draft copy saved.', 'success');
    return res.post;
  };

  const reschedulePost = async (id: string, scheduledAt: string, timezone?: string) => {
    await updatePost(id, { scheduled_at: scheduledAt, ...(timezone ? { timezone } : {}) });
    pushToast('Rescheduled', 'Calendar schedule updated.', 'success');
  };

  const submitPostForApproval = async (
    id: string,
    comment?: string,
    stage: 'internal_review' | 'pending_approval' = 'pending_approval'
  ) => {
    const res = await apiRequest<{ post: Post }>(`/api/posts/${id}/submit`, {
      method: 'POST',
      body: { comment, stage },
    });
    setData((prev) => ({ ...prev, posts: prev.posts.map((p) => (p.id === id ? res.post : p)) }));
    pushToast('Submitted for Approval', 'Approval notification sent.', 'success');
  };

  const reviewPostApproval = async (
    id: string,
    decision: ApprovalReviewDecision,
    comment?: string
  ) => {
    const res = await apiRequest<{ post: Post }>(`/api/posts/${id}/review`, {
      method: 'POST',
      body: { decision, comment },
    });
    setData((prev) => ({ ...prev, posts: prev.posts.map((p) => (p.id === id ? res.post : p)) }));
    pushToast('Review Recorded', `Status updated: ${res.post.status.replace('_', ' ')}`, 'success');
  };

  const deletePost = async (id: string) => {
    await apiRequest(`/api/posts/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, posts: prev.posts.filter((p) => p.id !== id) }));
    pushToast('Post Deleted', 'Removed from calendar.', 'info');
  };

  const savePostTemplate = async (input: Omit<PostTemplate, 'id' | 'workspace_id' | 'created_at'>) => {
    const res = await apiRequest<{ template: PostTemplate }>('/api/posts/templates', {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({ ...prev, postTemplates: [res.template, ...prev.postTemplates] }));
    pushToast('Template Saved', res.template.name, 'success');
  };

  const deletePostTemplate = async (id: string) => {
    await apiRequest(`/api/posts/templates/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, postTemplates: prev.postTemplates.filter((t) => t.id !== id) }));
  };

  // -------------------- MEDIA LIBRARY --------------------
  const createFolder = async (name: string, clientId?: string | null) => {
    const cid = clientId ?? (activeClientId !== 'all' ? activeClientId : visibleClients[0]?.id ?? '');
    const res = await apiRequest<{ folder: MediaFolder }>('/api/media/folders', {
      method: 'POST',
      body: { name, client_id: cid },
    });
    setData((prev) => ({ ...prev, mediaFolders: [...prev.mediaFolders, res.folder] }));
  };

  const renameMediaFolder = async (id: string, name: string) => {
    const res = await apiRequest<{ folder: MediaFolder }>(`/api/media/folders/${id}`, {
      method: 'PATCH',
      body: { name },
    });
    setData((prev) => ({
      ...prev,
      mediaFolders: prev.mediaFolders.map((f) => (f.id === id ? res.folder : f)),
    }));
  };

  const deleteMediaFolder = async (id: string) => {
    await apiRequest(`/api/media/folders/${id}`, { method: 'DELETE' });
    setData((prev) => ({
      ...prev,
      mediaFolders: prev.mediaFolders.filter((f) => f.id !== id),
      mediaAssets: prev.mediaAssets.map((a) => (a.folder_id === id ? { ...a, folder_id: null } : a)),
    }));
  };

  const uploadMediaFile = async (
    file: File,
    folderId: string | null = null,
    clientId?: string | null,
    preferredKind?: MediaAssetKind
  ): Promise<MediaAsset> => {
    const validation = validateMediaUpload(file, false);
    if (!validation.valid) {
      const msg = validation.error || 'Invalid upload file.';
      pushToast('Invalid File', msg, 'error');
      throw new Error(msg);
    }

    const cid = clientId ?? (activeClientId !== 'all' ? activeClientId : visibleClients[0]?.id ?? '');
    const kind = preferredKind ?? inferMediaKind(file);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('client_id', cid);
    if (folderId) formData.append('folder_id', folderId);
    formData.append('media_type', kind);

    const res = await apiUploadFormData<{ asset: MediaAsset }>('/api/media/upload', formData);
    setData((prev) => ({ ...prev, mediaAssets: [res.asset, ...prev.mediaAssets] }));
    pushToast('Uploaded to Cloud Storage', res.asset.name, 'success');
    return res.asset;
  };

  const renameMediaAsset = async (id: string, name: string) => {
    const res = await apiRequest<{ asset: MediaAsset }>(`/api/media/assets/${id}`, {
      method: 'PATCH',
      body: { name },
    });
    setData((prev) => ({
      ...prev,
      mediaAssets: prev.mediaAssets.map((a) => (a.id === id ? res.asset : a)),
    }));
  };

  const moveMediaAsset = async (id: string, folderId: string | null) => {
    const res = await apiRequest<{ asset: MediaAsset }>(`/api/media/assets/${id}`, {
      method: 'PATCH',
      body: { folder_id: folderId },
    });
    setData((prev) => ({
      ...prev,
      mediaAssets: prev.mediaAssets.map((a) => (a.id === id ? res.asset : a)),
    }));
  };

  const deleteMediaAsset = async (id: string) => {
    await apiRequest(`/api/media/assets/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, mediaAssets: prev.mediaAssets.filter((a) => a.id !== id) }));
    pushToast('Asset Deleted', 'Removed from cloud storage and database.', 'info');
  };

  const saveCaptionToLibrary = async (input: Omit<SavedCaption, 'id' | 'workspace_id' | 'created_at'>) => {
    const cid = input.client_id ?? (activeClientId !== 'all' ? activeClientId : visibleClients[0]?.id ?? '');
    const res = await apiRequest<{ caption: SavedCaption }>('/api/media/captions', {
      method: 'POST',
      body: { ...input, client_id: cid },
    });
    setData((prev) => ({ ...prev, savedCaptions: [res.caption, ...prev.savedCaptions] }));
  };

  const deleteSavedCaption = async (id: string) => {
    await apiRequest(`/api/media/captions/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, savedCaptions: prev.savedCaptions.filter((c) => c.id !== id) }));
  };

  const saveHashtagCollection = async (
    input: Omit<HashtagCollection, 'id' | 'workspace_id' | 'created_at'>
  ) => {
    const cid = input.client_id ?? (activeClientId !== 'all' ? activeClientId : visibleClients[0]?.id ?? '');
    const res = await apiRequest<{ hashtagCollection: HashtagCollection }>('/api/media/hashtags', {
      method: 'POST',
      body: { ...input, client_id: cid },
    });
    setData((prev) => ({
      ...prev,
      hashtagCollections: [res.hashtagCollection, ...prev.hashtagCollections],
    }));
  };

  const deleteHashtagCollection = async (id: string) => {
    await apiRequest(`/api/media/hashtags/${id}`, { method: 'DELETE' });
    setData((prev) => ({
      ...prev,
      hashtagCollections: prev.hashtagCollections.filter((h) => h.id !== id),
    }));
  };

  // -------------------- AI CONTENT IDEAS --------------------
  const createAIConversation = (companyId: string, title = 'Content Ideas Session'): AIConversation => ({
    id: `ai-${Date.now()}`,
    workspace_id: activeWorkspace.id,
    company_id: companyId,
    title,
    messages: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  const appendAIMessages = async () => {};
  const deleteAIConversation = async () => {};

  const saveContentIdea = async (input: Omit<SavedContentIdea, 'id' | 'workspace_id' | 'created_at'>) => {
    const res = await apiRequest<{ idea: SavedContentIdea }>('/api/ideas', {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({ ...prev, savedContentIdeas: [res.idea, ...prev.savedContentIdeas] }));
    pushToast('Idea Saved', 'Saved to company content ideas.', 'success');
  };

  const deleteContentIdea = async (id: string) => {
    await apiRequest(`/api/ideas/${id}`, { method: 'DELETE' });
    setData((prev) => ({
      ...prev,
      savedContentIdeas: prev.savedContentIdeas.filter((i) => i.id !== id),
    }));
  };

  // -------------------- CAMPAIGNS --------------------
  const addCampaign = async (input: Omit<Campaign, 'id' | 'workspace_id' | 'created_at'>) => {
    const res = await apiRequest<{ campaign: Campaign }>('/api/campaigns', {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({ ...prev, campaigns: [res.campaign, ...prev.campaigns] }));
    pushToast('Campaign Created', res.campaign.name, 'success');
  };

  const updateCampaign = async (id: string, updates: Partial<Campaign>) => {
    const res = await apiRequest<{ campaign: Campaign }>(`/api/campaigns/${id}`, {
      method: 'PATCH',
      body: updates,
    });
    setData((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) => (c.id === id ? res.campaign : c)),
    }));
  };

  const deleteCampaign = async (id: string) => {
    await apiRequest(`/api/campaigns/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, campaigns: prev.campaigns.filter((c) => c.id !== id) }));
  };

  // -------------------- ANALYTICS & REPORTS --------------------
  const recordManualAnalytics = async (
    point: Omit<AnalyticsDailyPoint, 'label' | 'is_demo' | 'source'>
  ) => {
    const cid = point.client_id ?? (activeClientId !== 'all' ? activeClientId : visibleClients[0]?.id ?? '');
    const res = await apiRequest<{ point: AnalyticsDailyPoint }>('/api/analytics/manual', {
      method: 'POST',
      body: { ...point, client_id: cid },
    });
    setData((prev) => ({ ...prev, analyticsSeries: [...prev.analyticsSeries, res.point] }));
    pushToast('Analytics Logged', 'Manual metrics recorded.', 'success');
  };

  const refreshSocialAnalytics = async () => {
    await hydrateFromServer();
    pushToast('Analytics Refreshed', 'Fetched latest analytics from backend.', 'info');
  };

  const generateMonthlyReport = async (
    input: Omit<MonthlyReport, 'id' | 'workspace_id' | 'generated_by_name' | 'created_at'>
  ): Promise<MonthlyReport> => {
    const res = await apiRequest<{ report: MonthlyReport }>('/api/reports', {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({ ...prev, monthlyReports: [res.report, ...prev.monthlyReports] }));
    pushToast('Report Saved', res.report.title, 'success');
    return res.report;
  };

  // -------------------- INBOX --------------------
  const addConversationNoteOrReply = async () => {};
  const assignConversation = async () => {};
  const toggleConversationResolved = async () => {};

  // -------------------- TEAM & ADMIN ACCOUNT CREATION --------------------
  const inviteTeamMember = async (
    fullName: string,
    email: string,
    role: TeamRole,
    assignedCompanyIds: string[] = [],
    avatarUrl?: string | null,
    initialPassword?: string
  ): Promise<{ error?: string }> => {
    try {
      const res = await apiRequest<{ user: TeamMember }>('/api/users', {
        method: 'POST',
        body: {
          full_name: fullName,
          email,
          role: normalizeRole(role),
          assigned_company_ids: assignedCompanyIds,
          avatar_url: avatarUrl ?? null,
          ...(initialPassword ? { password: initialPassword } : {}),
        },
      });
      setData((prev) => ({
        ...prev,
        teamMembers: [...prev.teamMembers, { ...res.user, role: normalizeRole(res.user.role) }],
      }));
      pushToast('Account Created', `${res.user.full_name} added (${res.user.role.replace('_', ' ')}).`, 'success');
      return {};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create account.';
      pushToast('Account Creation Failed', msg, 'error');
      return { error: msg };
    }
  };

  const updateTeamMember = async (
    id: string,
    updates: Partial<Pick<TeamMember, 'full_name' | 'email' | 'role' | 'assigned_company_ids' | 'status' | 'avatar_url'>> & {
      password?: string;
    }
  ): Promise<{ error?: string }> => {
    try {
      const res = await apiRequest<{ user: TeamMember }>(`/api/users/${id}`, {
        method: 'PATCH',
        body: {
          ...updates,
          ...(updates.role ? { role: normalizeRole(updates.role) } : {}),
        },
      });
      setData((prev) => ({
        ...prev,
        teamMembers: prev.teamMembers.map((m) =>
          m.id === id ? { ...res.user, role: normalizeRole(res.user.role) } : m
        ),
      }));
      pushToast(
        updates.password ? 'Password Reset' : 'Account Updated',
        updates.password ? `Updated password for ${res.user.full_name}.` : res.user.full_name,
        'success'
      );
      return {};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update account.';
      pushToast('Update Failed', msg, 'error');
      return { error: msg };
    }
  };

  const updateTeamMemberRole = async (id: string, role: TeamRole) => {
    await updateTeamMember(id, { role });
  };

  const removeTeamMember = async (id: string) => {
    try {
      await apiRequest(`/api/users/${id}`, { method: 'DELETE' });
      setData((prev) => ({ ...prev, teamMembers: prev.teamMembers.filter((m) => m.id !== id) }));
      pushToast('Account Removed', 'User access revoked and removed.', 'info');
    } catch (err) {
      pushToast('Remove Failed', err instanceof Error ? err.message : 'Unable to remove account.', 'error');
    }
  };

  // -------------------- SUPPORT & ANNOUNCEMENTS --------------------
  const submitSupportRequest = async (input: {
    subject: string;
    description: string;
    company_id?: string | null;
    priority: SupportPriority;
  }) => {
    const res = await apiRequest<{ request: SupportRequest }>('/api/support', {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({ ...prev, supportRequests: [res.request, ...prev.supportRequests] }));
    pushToast('Support Request Submitted', res.request.subject, 'success');
  };

  const updateSupportRequest = async (
    id: string,
    updates: { status?: SupportStatus; admin_response?: string }
  ) => {
    const res = await apiRequest<{ request: SupportRequest }>(`/api/support/${id}`, {
      method: 'PATCH',
      body: updates,
    });
    setData((prev) => ({
      ...prev,
      supportRequests: prev.supportRequests.map((s) => (s.id === id ? res.request : s)),
    }));
  };

  const createAnnouncement = async (input: {
    title: string;
    message: string;
    company_id?: string | null;
    priority: SupportPriority;
  }) => {
    const res = await apiRequest<{ announcement: Announcement }>('/api/announcements', {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({ ...prev, announcements: [res.announcement, ...prev.announcements] }));
  };

  const deleteAnnouncement = async (id: string) => {
    await apiRequest(`/api/announcements/${id}`, { method: 'DELETE' });
    setData((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
  };

  // -------------------- TASKS --------------------
  const addTask = async (
    input: Omit<TeamTask, 'id' | 'workspace_id' | 'created_at' | 'comments' | 'attachments' | 'activity'> & {
      attachments?: TaskAttachment[];
    }
  ): Promise<TeamTask> => {
    const cid = input.client_id ?? (activeClientId !== 'all' ? activeClientId : visibleClients[0]?.id ?? '');
    const res = await apiRequest<{ task: TeamTask }>('/api/tasks', {
      method: 'POST',
      body: { ...input, client_id: cid },
    });
    setData((prev) => ({ ...prev, tasks: [res.task, ...prev.tasks] }));
    pushToast('Task Created', res.task.title, 'success');
    return res.task;
  };

  const updateTask = async (id: string, updates: Partial<TeamTask>) => {
    const res = await apiRequest<{ task: TeamTask }>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: updates,
    });
    setData((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === id ? res.task : t)) }));
  };

  const addTaskComment = async (taskId: string, body: string) => {
    const res = await apiRequest<{ task: TeamTask }>(`/api/tasks/${taskId}/comments`, {
      method: 'POST',
      body: { body },
    });
    setData((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === taskId ? res.task : t)) }));
  };

  const addTaskAttachment = async (
    taskId: string,
    attachment: Omit<TaskAttachment, 'id' | 'task_id' | 'created_at'>
  ) => {
    const existing = data.tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const nextAttachments = [
      ...(existing.attachments ?? []),
      {
        ...attachment,
        id: `att-${Date.now()}`,
        task_id: taskId,
        created_at: new Date().toISOString(),
      },
    ];
    await updateTask(taskId, { attachments: nextAttachments });
  };

  const deleteTask = async (id: string) => {
    await apiRequest(`/api/tasks/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  };

  // -------------------- NOTIFICATIONS --------------------
  const pushNotification = () => {};

  const markNotificationRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  // -------------------- BILLING & INVOICES --------------------
  const addInvoice = async (input: Omit<InvoiceRecord, 'id' | 'workspace_id' | 'created_at'>) => {
    const res = await apiRequest<{ invoice: InvoiceRecord }>('/api/billing', {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({ ...prev, invoices: [res.invoice, ...prev.invoices] }));
    pushToast('Invoice Created', res.invoice.invoice_number, 'success');
  };

  const updateInvoiceStatus = async (id: string, status: InvoiceStatus) => {
    const res = await apiRequest<{ invoice: InvoiceRecord }>(`/api/billing/${id}`, {
      method: 'PATCH',
      body: { status },
    });
    setData((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => (i.id === id ? res.invoice : i)),
    }));
  };

  const addInvoicePayment = async (
    invoiceId: string,
    input: Omit<PaymentTransaction, 'id' | 'workspace_id' | 'invoice_id'>
  ) => {
    const res = await apiRequest<{ invoice: InvoiceRecord }>(`/api/billing/${invoiceId}/payments`, {
      method: 'POST',
      body: input,
    });
    setData((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => (i.id === invoiceId ? res.invoice : i)),
    }));
    pushToast('Payment Recorded', res.invoice.invoice_number, 'success');
  };

  const sendInvoiceReminder = async (invoiceId: string) => {
    const res = await apiRequest<{ invoice: InvoiceRecord }>(`/api/billing/${invoiceId}`, {
      method: 'PATCH',
      body: { last_reminder_sent_at: new Date().toISOString() },
    });
    setData((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => (i.id === invoiceId ? res.invoice : i)),
    }));
    pushToast('Reminder Logged', 'Payment reminder timestamp recorded.', 'info');
  };

  const deleteInvoice = async (id: string) => {
    await apiRequest(`/api/billing/${id}`, { method: 'DELETE' });
    setData((prev) => ({ ...prev, invoices: prev.invoices.filter((i) => i.id !== id) }));
  };

  // -------------------- EXPORT BACKUP --------------------
  const exportWorkspaceBackup = () => JSON.stringify(data, null, 2);
  const restoreWorkspaceBackup = () => ({
    ok: false,
    error: 'Workspace records are managed directly by MongoDB Atlas.',
  });

  return (
    <AppContext.Provider
      value={{
        isAuthenticated,
        authLoading,
        needsSuperAdminSetup,
        isDemoMode: false,
        isPasswordRecovery,
        user: data.userProfile,
        setupSuperAdmin,
        signIn,
        signInWithGoogle,
        signUp,
        requestPasswordReset,
        completePasswordReset,
        signOut,
        updateUserProfile,
        activeRoute,
        navigate,
        postDraftPrefill,
        clearPostDraftPrefill: () => setPostDraftPrefill(null),
        taskFilterPrefill,
        navigateToTasks,
        clearTaskFilterPrefill: () => setTaskFilterPrefill(null),
        viewAsClientId,
        enterClientPreview,
        exitClientPreview,
        globalSearch,
        setGlobalSearch,
        dateRange,
        setDateRange,
        sidebarCollapsed,
        setSidebarCollapsed,
        workspaces: data.workspaces,
        activeWorkspaceId: activeWorkspace.id,
        activeWorkspace,
        setActiveWorkspaceId,
        createWorkspace,
        updateWorkspaceName,
        toggleBillingModule,
        clients: visibleClients,
        allClients: visibleClients,
        activeClientId,
        setActiveClientId,
        selectedClientDetailId,
        setSelectedClientDetailId,
        addClient,
        updateClient,
        deleteClient,
        companyCommunications,
        addCompanyCommunication,
        toggleOnboardingChecklistItem,
        addOnboardingChecklistItem,
        socialAccounts,
        addSocialAccount,
        updateSocialAccount,
        syncSocialAccount,
        deleteSocialAccount,
        apiErrorLogs: data.apiErrorLogs,
        logApiEvent,
        publishingJobs: data.publishingJobs,
        queuePostForPublishing,
        publishPostNow,
        cancelPublishingJob,
        retryPublishingJob,
        runDuePublishingJobs,
        posts,
        allWorkspacePosts,
        postTemplates: data.postTemplates,
        savePost,
        updatePost,
        duplicatePost,
        reschedulePost,
        submitPostForApproval,
        reviewPostApproval,
        deletePost,
        savePostTemplate,
        deletePostTemplate,
        mediaFolders,
        mediaAssets,
        savedCaptions,
        hashtagCollections,
        createFolder,
        renameMediaFolder,
        deleteMediaFolder,
        uploadMediaFile,
        renameMediaAsset,
        moveMediaAsset,
        deleteMediaAsset,
        saveCaptionToLibrary,
        deleteSavedCaption,
        saveHashtagCollection,
        deleteHashtagCollection,
        aiConversations: data.aiConversations,
        savedContentIdeas: data.savedContentIdeas,
        createAIConversation,
        appendAIMessages,
        deleteAIConversation,
        saveContentIdea,
        deleteContentIdea,
        campaigns,
        addCampaign,
        updateCampaign,
        deleteCampaign,
        analyticsSeries,
        recordManualAnalytics,
        refreshSocialAnalytics,
        monthlyReports,
        generateMonthlyReport,
        conversations: data.conversations,
        addConversationNoteOrReply,
        assignConversation,
        toggleConversationResolved,
        teamMembers: data.teamMembers,
        currentTeamMember,
        currentRole,
        isSuperAdmin,
        canManageCompany,
        canEditContent,
        canApproveAsClient,
        isClientPortal,
        isDeactivated,
        inviteTeamMember,
        updateTeamMember,
        updateTeamMemberRole,
        removeTeamMember,
        supportRequests: data.supportRequests,
        submitSupportRequest,
        updateSupportRequest,
        announcements: data.announcements,
        createAnnouncement,
        deleteAnnouncement,
        tasks,
        allWorkspaceTasks,
        addTask,
        updateTask,
        addTaskComment,
        addTaskAttachment,
        deleteTask,
        notifications,
        pushNotification,
        markNotificationRead,
        markAllNotificationsRead,
        activityLogs,
        invoices,
        addInvoice,
        updateInvoiceStatus,
        addInvoicePayment,
        sendInvoiceReminder,
        deleteInvoice,
        exportWorkspaceBackup,
        restoreWorkspaceBackup,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
