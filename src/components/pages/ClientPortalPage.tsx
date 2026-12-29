import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileBarChart,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  RotateCcw,
  Send,
  Upload,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORMS, formatCurrency } from '../../lib/platforms';
import { downloadCSV, exportReportToPDF } from '../../lib/exportUtils';
import type { Post } from '../../types';
import { Badge, EmptyState, Modal, PlatformPill } from '../ui/Primitives';
import { PostStatusBadge } from '../ui/PostStatus';

type PortalTab = 'overview' | 'approvals' | 'calendar' | 'assets' | 'reports' | 'messages' | 'billing';

export const ClientPortalPage: React.FC = () => {
  const {
    clients,
    activeClientId,
    posts,
    teamMembers,
    mediaAssets,
    monthlyReports,
    invoices,
    companyCommunications,
    notifications,
    activeWorkspace,
    analyticsSeries,
    reviewPostApproval,
    uploadMediaFile,
    addCompanyCommunication,
    navigate,
    pushToast,
  } = useApp();

  const company = useMemo(
    () =>
      clients.find((c) => c.id === activeClientId) || clients[0] || null,
    [clients, activeClientId]
  );

  const [tab, setTab] = useState<PortalTab>('overview');
  const [previewPost, setPreviewPost] = useState<Post | null>(null);
  const [decisionComment, setDecisionComment] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [uploadingAsset, setUploadingAsset] = useState(false);

  const accountManager = useMemo(
    () => (company?.manager_id ? teamMembers.find((m) => m.id === company.manager_id) || null : null),
    [company, teamMembers]
  );

  const companyPosts = useMemo(
    () => (company ? posts.filter((p) => p.client_id === company.id) : []),
    [posts, company]
  );

  const pendingApprovals = useMemo(
    () => companyPosts.filter((p) => p.status === 'pending_approval'),
    [companyPosts]
  );

  const scheduledAndPublished = useMemo(
    () =>
      companyPosts.filter((p) =>
        ['approved', 'ready_to_publish', 'scheduled', 'published'].includes(p.status)
      ),
    [companyPosts]
  );

  const companyAssets = useMemo(
    () => (company ? mediaAssets.filter((a) => a.client_id === company.id) : []),
    [mediaAssets, company]
  );

  const companyComms = useMemo(
    () =>
      company
        ? companyCommunications.filter(
            (c) => c.company_id === company.id && c.visibility === 'client'
          )
        : [],
    [companyCommunications, company]
  );

  const companyReports = useMemo(
    () =>
      company
        ? monthlyReports.filter((r) => r.company_id === company.id && r.visible_to_client)
        : [],
    [monthlyReports, company]
  );

  const companyInvoices = useMemo(
    () => (company ? invoices.filter((i) => i.company_id === company.id) : []),
    [invoices, company]
  );

  const handleApprovalDecision = async (
    postId: string,
    decision: 'approved' | 'changes_requested' | 'rejected'
  ) => {
    if ((decision === 'changes_requested' || decision === 'rejected') && !decisionComment.trim()) {
      pushToast('Comment required', 'Please enter revision feedback or rejection reason.', 'error');
      return;
    }
    await reviewPostApproval(postId, decision, decisionComment.trim() || undefined);
    setDecisionComment('');
    setPreviewPost(null);
  };

  const handleUploadBrandAsset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !company) return;
    setUploadingAsset(true);
    try {
      await uploadMediaFile(
        file,
        null,
        company.id,
        file.type.startsWith('video/')
          ? 'video'
          : file.type === 'application/pdf'
            ? 'document'
            : 'logo'
      );
    } finally {
      setUploadingAsset(false);
      e.target.value = '';
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company || !messageInput.trim()) return;
    await addCompanyCommunication(company.id, messageInput.trim(), 'client');
    setMessageInput('');
  };

  const handleDownloadPortalReportPDF = () => {
    if (!company) return;
    const isConnected = analyticsSeries.some((p) => !p.is_demo);
    exportReportToPDF({
      workspaceName: activeWorkspace?.name || 'PLANNER',
      client: company,
      dateRangeLabel: 'Client Portal Summary',
      isDemoData: !isConnected,
      metrics: {
        followers: companyReports[0]?.summary_json.followers ?? 0,
        reach: companyReports[0]?.summary_json.reach ?? 0,
        impressions: companyReports[0]?.summary_json.impressions ?? 0,
        engagementRate: companyReports[0]?.summary_json.engagement_rate ?? 0,
        publishedPosts: companyPosts.filter((p) => p.status === 'published').length,
        scheduledPosts: companyPosts.filter((p) => p.status === 'scheduled').length,
      },
      accounts: [],
      topPosts: companyPosts.slice(0, 4),
      campaigns: [],
      analyticsSeries,
      approvalSummary: {
        pending: pendingApprovals.length,
        approved: companyPosts.filter((p) => p.status === 'approved' || p.status === 'ready_to_publish').length,
        changesRequested: companyPosts.filter((p) => p.status === 'changes_requested').length,
      },
    });
    pushToast('PDF downloaded', `${company.name} client report exported.`, 'success');
  };

  if (!company) {
    return (
      <EmptyState
        icon={<FileText className="w-5 h-5" />}
        title="No company assigned to your Client Portal"
        description="Contact your agency account manager to assign your brand workspace."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Isolated Client Portal Header */}
      <div className="sf-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          {company.logo_url ? (
            <img
              src={company.logo_url}
              alt={company.name}
              className="w-12 h-12 rounded-xl object-cover border border-[#E5E5E5]"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-[#171717] text-[#FFFFFF] flex items-center justify-center text-sm font-semibold">
              {company.name
                .split(' ')
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="sf-page-title">{company.name}</h2>
              <Badge variant="beige">Client Portal</Badge>
            </div>
            <p className="text-xs text-[#525252] mt-1">
              {company.industry}
              {company.location ? ` • ${company.location}` : ''}
            </p>
          </div>
        </div>

        {accountManager && (
          <div className="px-4 py-3 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] text-xs space-y-1 min-w-[240px]">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
              Assigned Account Manager
            </p>
            <p className="font-semibold text-[#171717]">{accountManager.full_name}</p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#525252]">
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3 h-3" />
                {accountManager.email}
              </span>
              {company.contact_phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  {company.contact_phone}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Portal Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E5E5E5] pb-3">
        {(
          [
            ['overview', 'Overview'],
            ['approvals', `Approvals (${pendingApprovals.length})`],
            ['calendar', 'Content Schedule'],
            ['assets', `Brand Assets & Docs (${companyAssets.length})`],
            ['reports', `Reports (${companyReports.length})`],
            ['messages', 'Team Communication'],
            ...(activeWorkspace?.enable_billing
              ? ([['billing', `Invoices (${companyInvoices.length})`]] as [PortalTab, string][])
              : []),
          ] as [PortalTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
              tab === id
                ? 'bg-[#171717] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] border border-[#E5E5E5] text-[#525252] hover:bg-[#F5F5F5] hover:text-[#171717]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sf-card p-5">
              <p className="text-xs text-[#525252] font-medium">Awaiting Your Approval</p>
              <p className="text-2xl font-semibold text-[#171717] mt-2">{pendingApprovals.length}</p>
              <button
                type="button"
                onClick={() => setTab('approvals')}
                className="text-[11px] font-medium text-[#171717] underline mt-2"
              >
                Review requests
              </button>
            </div>
            <div className="sf-card p-5">
              <p className="text-xs text-[#525252] font-medium">Approved & Scheduled</p>
              <p className="text-2xl font-semibold text-[#171717] mt-2">
                {companyPosts.filter((p) => ['approved', 'ready_to_publish', 'scheduled'].includes(p.status)).length}
              </p>
              <p className="text-[11px] text-[#737373] mt-2">Queued in your content calendar</p>
            </div>
            <div className="sf-card p-5">
              <p className="text-xs text-[#525252] font-medium">Published Posts</p>
              <p className="text-2xl font-semibold text-[#171717] mt-2">
                {companyPosts.filter((p) => p.status === 'published').length}
              </p>
              <p className="text-[11px] text-[#737373] mt-2">Live across connected channels</p>
            </div>
            <div className="sf-card p-5">
              <p className="text-xs text-[#525252] font-medium">Unread Notifications</p>
              <p className="text-2xl font-semibold text-[#171717] mt-2">
                {notifications.filter((n) => !n.read).length}
              </p>
              <button
                type="button"
                onClick={() => navigate('notifications')}
                className="text-[11px] font-medium text-[#171717] underline mt-2"
              >
                Open notifications
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="sf-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="sf-section-title">Pending Client Approvals</h3>
                <button
                  type="button"
                  onClick={() => setTab('approvals')}
                  className="text-xs font-medium text-[#171717] underline"
                >
                  View all
                </button>
              </div>
              {pendingApprovals.length === 0 ? (
                <p className="text-xs text-[#525252]">No posts are waiting on your review right now.</p>
              ) : (
                <div className="space-y-3">
                  {pendingApprovals.slice(0, 4).map((post) => (
                    <div
                      key={post.id}
                      className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#171717] truncate">
                          {post.title || post.caption.slice(0, 45)}
                        </p>
                        <p className="text-[11px] text-[#525252] mt-0.5 truncate">{post.caption}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewPost(post)}
                        className="sf-btn-primary text-xs shrink-0"
                      >
                        Preview & Decide
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sf-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="sf-section-title">Brand Profile & Guidelines</h3>
              </div>
              <p className="text-xs text-[#525252] leading-relaxed">
                {company.brand_guidelines || company.description || 'Your workspace brand guidelines are synced with your agency team.'}
              </p>
              <div className="flex flex-wrap gap-2">
                {(company.brand_colors ?? []).map((hex) => (
                  <span
                    key={hex}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E5E5E5] bg-[#FFFFFF] text-[11px] text-[#171717]"
                  >
                    <span className="w-3 h-3 rounded-sm border border-[#E5E5E5]" style={{ backgroundColor: hex }} />
                    {hex}
                  </span>
                ))}
                {(company.brand_fonts ?? []).map((f) => (
                  <span
                    key={f}
                    className="px-2.5 py-1 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] text-[11px] text-[#525252]"
                  >
                    Font: {f}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* APPROVALS */}
      {tab === 'approvals' && (
        <div className="space-y-4">
          {companyPosts.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-5 h-5" />}
              title="No content submitted yet"
              description="Submitted agency posts will appear here for your preview, approval, or revision notes."
            />
          ) : (
            companyPosts.map((post) => (
              <div key={post.id} className="sf-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-[#171717]">
                        {post.title || 'Scheduled Post'}
                      </h4>
                      <PostStatusBadge status={post.status} />
                      {post.content_format && (
                        <Badge variant="neutral">{post.content_format.replace('_', ' ')}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-[#525252] mt-1 whitespace-pre-line">{post.caption}</p>
                    {post.hashtags.length > 0 && (
                      <p className="text-[11px] text-[#737373] mt-1">{post.hashtags.join(' ')}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {post.platforms.map((p) => (
                      <PlatformPill key={p} platform={p} compact />
                    ))}
                  </div>
                </div>

                {post.media_urls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {post.media_urls.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt="Creative preview"
                        className="w-24 h-24 rounded-lg object-cover border border-[#E5E5E5]"
                      />
                    ))}
                  </div>
                )}

                {post.approval_history && post.approval_history.length > 0 && (
                  <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
                      Decision History
                    </p>
                    {post.approval_history.slice(-3).map((item) => (
                      <p key={item.id} className="text-[11px] text-[#525252]">
                        <strong className="text-[#171717]">{item.actor_name}</strong> ({item.action.replace(/_/g, ' ')})
                        {item.comment ? `: "${item.comment}"` : ''} • {new Date(item.created_at).toLocaleString()}
                      </p>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#737373]">
                    {post.scheduled_at
                      ? `Target publish: ${new Date(post.scheduled_at).toLocaleString()}`
                      : 'No target publish time assigned yet'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewPost(post)}
                    className="sf-btn-primary text-xs"
                  >
                    {post.status === 'pending_approval' ? 'Review & Approve' : 'Preview Details'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* CALENDAR / SCHEDULE */}
      {tab === 'calendar' && (
        <div className="sf-card overflow-hidden">
          <table className="sf-table">
            <thead>
              <tr>
                <th>Content</th>
                <th>Platforms</th>
                <th>Target Schedule</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {scheduledAndPublished.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-xs text-[#525252] py-8">
                    No approved or scheduled content yet.
                  </td>
                </tr>
              ) : (
                scheduledAndPublished.map((post) => (
                  <tr key={post.id}>
                    <td>
                      <p className="font-medium text-[#171717]">{post.title || post.caption.slice(0, 42)}</p>
                      <p className="text-[11px] text-[#525252] truncate max-w-md">{post.caption}</p>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {post.platforms.map((pl) => (
                          <PlatformPill key={pl} platform={pl} compact />
                        ))}
                      </div>
                    </td>
                    <td className="text-xs text-[#525252]">
                      {post.scheduled_at ? new Date(post.scheduled_at).toLocaleString() : '—'}
                    </td>
                    <td>
                      <PostStatusBadge status={post.status} />
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => setPreviewPost(post)}
                        className="sf-btn-secondary text-xs"
                      >
                        Preview
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* BRAND ASSETS & DOCS */}
      {tab === 'assets' && (
        <div className="space-y-4">
          <div className="sf-card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="sf-section-title">Client Brand Assets & Documents</h3>
              <p className="text-xs text-[#525252] mt-0.5">
                Upload logos, brand kits, banners, videos, or reference documents directly for your team.
              </p>
            </div>
            <label className="sf-btn-primary text-xs cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingAsset ? 'Uploading...' : 'Upload Brand Asset'}</span>
              <input
                type="file"
                className="hidden"
                accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx,.svg"
                onChange={handleUploadBrandAsset}
              />
            </label>
          </div>

          {companyAssets.length === 0 ? (
            <EmptyState
              icon={<Upload className="w-5 h-5" />}
              title="No brand assets uploaded yet"
              description="Upload your logos, guidelines PDF, or raw campaign photography here."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {companyAssets.map((asset) => (
                <div key={asset.id} className="sf-card p-4 space-y-3">
                  <div className="aspect-video rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] overflow-hidden flex items-center justify-center">
                    {asset.media_type === 'video' || asset.media_type === 'reel' ? (
                      <video src={asset.file_url} controls className="w-full h-full object-cover" />
                    ) : asset.media_type === 'document' ? (
                      <div className="text-center p-4">
                        <FileText className="w-8 h-8 text-[#525252] mx-auto" />
                        <p className="text-xs text-[#525252] mt-1 truncate max-w-[180px]">{asset.name}</p>
                      </div>
                    ) : (
                      <img src={asset.file_url} alt={asset.name} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#171717] truncate">{asset.name}</p>
                      <p className="text-[11px] text-[#737373] capitalize">{asset.media_type}</p>
                    </div>
                    <a
                      href={asset.file_url}
                      download={asset.name}
                      target="_blank"
                      rel="noreferrer"
                      className="sf-btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="sf-card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="sf-section-title">Monthly Performance & Operations Reports</h3>
              <p className="text-xs text-[#525252] mt-0.5">
                Download summary reports shared with {company.name}.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadCSV(
                    `${company.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-posts.csv`,
                    ['Title', 'Platforms', 'Status', 'Scheduled At'],
                    companyPosts.map((p) => [
                      p.title || p.caption.slice(0, 40),
                      p.platforms.map((pl) => PLATFORMS[pl].label).join('; '),
                      p.status,
                      p.scheduled_at || '',
                    ])
                  )
                }
                className="sf-btn-secondary text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                CSV Export
              </button>
              <button type="button" onClick={handleDownloadPortalReportPDF} className="sf-btn-primary text-xs">
                <Download className="w-3.5 h-3.5" />
                PDF Export
              </button>
            </div>
          </div>

          {companyReports.length === 0 ? (
            <EmptyState
              icon={<FileBarChart className="w-5 h-5" />}
              title="No published monthly reports yet"
              description="Your agency team will publish monthly performance snapshots here once generated."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {companyReports.map((rep) => (
                <div key={rep.id} className="sf-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#171717]">{rep.title}</h4>
                      <p className="text-[11px] text-[#525252] mt-0.5">
                        Period: {rep.period_start} to {rep.period_end}
                      </p>
                    </div>
                    <Badge variant={rep.summary_json.data_source === 'connected' ? 'sage' : 'neutral'}>
                      {rep.summary_json.data_source === 'connected'
                        ? 'Connected Metrics'
                        : rep.summary_json.data_source === 'manual'
                          ? 'Recorded Metrics'
                          : 'Demonstration Summary'}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E5E5E5] text-xs">
                    <div>
                      <p className="text-[#737373]">Published</p>
                      <p className="font-semibold text-[#171717]">{rep.summary_json.published_posts}</p>
                    </div>
                    <div>
                      <p className="text-[#737373]">Approved</p>
                      <p className="font-semibold text-[#171717]">{rep.summary_json.approved_posts}</p>
                    </div>
                    <div>
                      <p className="text-[#737373]">Tasks Done</p>
                      <p className="font-semibold text-[#171717]">{rep.summary_json.completed_tasks}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TEAM COMMUNICATION */}
      {tab === 'messages' && (
        <div className="sf-card p-6 space-y-4">
          <div>
            <h3 className="sf-section-title">Client & Team Communication</h3>
            <p className="text-xs text-[#525252] mt-0.5">
              Direct communication thread with your assigned agency team for {company.name}.
            </p>
          </div>
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder={`Message ${accountManager?.full_name || 'your account team'}...`}
              className="sf-input flex-1"
            />
            <button type="submit" className="sf-btn-primary">
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
          <div className="space-y-2.5">
            {companyComms.length === 0 ? (
              <p className="text-xs text-[#525252]">No messages yet.</p>
            ) : (
              companyComms.map((item) => (
                <div key={item.id} className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5]">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#171717]">
                      {item.author_name} • <span className="font-normal text-[#525252] capitalize">{item.author_role}</span>
                    </span>
                    <span className="text-[#737373]">{new Date(item.created_at).toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-[#171717] mt-1">{item.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* CLIENT INVOICES */}
      {tab === 'billing' && activeWorkspace?.enable_billing && (
        <div className="sf-card overflow-hidden">
          <table className="sf-table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Due Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {companyInvoices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-xs text-[#525252] py-8">
                    No invoices linked to your account.
                  </td>
                </tr>
              ) : (
                companyInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="font-medium text-[#171717]">{inv.invoice_number}</td>
                    <td className="text-xs text-[#525252]">{inv.notes || 'Retainer'}</td>
                    <td className="font-medium text-[#171717]">
                      {formatCurrency(inv.amount, inv.currency)}
                    </td>
                    <td className="text-xs text-[#525252]">{inv.due_date}</td>
                    <td>
                      <Badge
                        variant={
                          inv.status === 'paid' ? 'sage' : inv.status === 'overdue' ? 'error' : 'beige'
                        }
                      >
                        {inv.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* PREVIEW & CLIENT DECISION MODAL */}
      <Modal
        open={Boolean(previewPost)}
        onClose={() => {
          setPreviewPost(null);
          setDecisionComment('');
        }}
        title={previewPost?.title || 'Post Preview & Approval'}
      >
        {previewPost && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {previewPost.platforms.map((p) => (
                  <PlatformPill key={p} platform={p} />
                ))}
              </div>
              <PostStatusBadge status={previewPost.status} />
            </div>

            {previewPost.media_urls.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {previewPost.media_urls.map((url, idx) =>
                  previewPost.media_type === 'video' || previewPost.media_type === 'reel' ? (
                    <video key={idx} src={url} controls className="w-full rounded-lg border border-[#E5E5E5]" />
                  ) : (
                    <img
                      key={idx}
                      src={url}
                      alt="Post attachment"
                      className="w-full rounded-lg border border-[#E5E5E5] object-cover max-h-60"
                    />
                  )
                )}
              </div>
            )}

            <div className="p-4 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] space-y-2">
              <p className="text-xs text-[#171717] whitespace-pre-line">{previewPost.caption}</p>
              {previewPost.hashtags.length > 0 && (
                <p className="text-xs text-[#525252]">{previewPost.hashtags.join(' ')}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1.5">
                <MessageSquare className="w-3.5 h-3.5 inline mr-1" />
                Client Approval Comment or Revision Feedback
              </label>
              <textarea
                rows={3}
                value={decisionComment}
                onChange={(e) => setDecisionComment(e.target.value)}
                placeholder="Add approval notes or specify requested changes..."
                className="sf-input"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => handleApprovalDecision(previewPost.id, 'rejected')}
                className="sf-btn-destructive text-xs"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>
              <button
                type="button"
                onClick={() => handleApprovalDecision(previewPost.id, 'changes_requested')}
                className="sf-btn-secondary text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Request Revisions</span>
              </button>
              <button
                type="button"
                onClick={() => handleApprovalDecision(previewPost.id, 'approved')}
                className="sf-btn-primary text-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Approve Content</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
