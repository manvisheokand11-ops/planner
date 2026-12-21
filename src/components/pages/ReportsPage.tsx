import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer, Share2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { downloadCSV, exportReportToPDF } from '../../lib/exportUtils';
import { formatNumber } from '../../lib/platforms';
import { Badge, DemoNoticeBanner, PlatformPill, SubNavBar } from '../ui/Primitives';
import { PostStatusBadge } from '../ui/PostStatus';

export const ReportsPage: React.FC = () => {
  const {
    activeWorkspace,
    clients,
    socialAccounts,
    posts,
    campaigns,
    tasks,
    analyticsSeries,
    monthlyReports,
    generateMonthlyReport,
    isClientPortal,
    activeClientId,
    canManageCompany,
    navigate,
    pushToast,
  } = useApp();

  const [selectedClientId, setSelectedClientId] = useState<string>(
    activeClientId !== 'all' ? activeClientId : isClientPortal && clients[0] ? clients[0].id : 'all'
  );
  const [reportMonth, setReportMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const [visibleToClient, setVisibleToClient] = useState<boolean>(true);

  const effectiveScopeId = isClientPortal ? (clients[0]?.id || 'all') : selectedClientId;
  const selectedClient = clients.find((c) => c.id === effectiveScopeId) || null;

  const scopedAccounts = useMemo(
    () =>
      effectiveScopeId === 'all'
        ? socialAccounts
        : socialAccounts.filter((a) => a.client_id === effectiveScopeId),
    [socialAccounts, effectiveScopeId]
  );

  const scopedPosts = useMemo(
    () =>
      effectiveScopeId === 'all'
        ? posts
        : posts.filter((p) => p.client_id === effectiveScopeId),
    [posts, effectiveScopeId]
  );

  const scopedCampaigns = useMemo(
    () =>
      effectiveScopeId === 'all'
        ? campaigns
        : campaigns.filter((c) => c.client_id === effectiveScopeId),
    [campaigns, effectiveScopeId]
  );

  const scopedTasks = useMemo(
    () =>
      effectiveScopeId === 'all'
        ? tasks
        : tasks.filter((t) => t.client_id === effectiveScopeId),
    [tasks, effectiveScopeId]
  );

  const scopedAnalytics = useMemo(
    () =>
      analyticsSeries.filter(
        (d) => effectiveScopeId === 'all' || !d.client_id || d.client_id === effectiveScopeId
      ),
    [analyticsSeries, effectiveScopeId]
  );

  const hasConnectedInsights = scopedAnalytics.some((d) => d.source === 'connected');
  const hasManualMetrics = scopedAnalytics.some((d) => d.source === 'manual');
  const totalFollowers = scopedAccounts.reduce((s, a) => s + a.followers_count, 0);
  const totalReach = scopedAnalytics.reduce((s, d) => s + d.reach, 0);
  const totalImpressions = scopedAnalytics.reduce((s, d) => s + d.impressions, 0);
  const avgEng = scopedAnalytics.length
    ? scopedAnalytics.reduce((s, d) => s + d.engagement_rate, 0) / scopedAnalytics.length
    : 0;

  const publishedCount = scopedPosts.filter((p) => p.status === 'published').length;
  const scheduledCount = scopedPosts.filter((p) => p.status === 'scheduled').length;
  const pendingApprovalCount = scopedPosts.filter((p) => p.status === 'pending_approval').length;
  const approvedCount = scopedPosts.filter(
    (p) => p.status === 'approved' || p.status === 'ready_to_publish'
  ).length;
  const changesRequestedCount = scopedPosts.filter((p) => p.status === 'changes_requested').length;

  const todayStr = new Date().toISOString().slice(0, 10);
  const completedTaskCount = scopedTasks.filter((t) => t.status === 'done').length;
  const pendingTaskCount = scopedTasks.filter((t) => t.status !== 'done').length;
  const overdueTaskCount = scopedTasks.filter(
    (t) => t.status !== 'done' && t.due_date && t.due_date < todayStr
  ).length;

  const topPosts = [...scopedPosts]
    .filter((p) => p.status === 'published')
    .sort((a, b) => (b.metrics?.reach ?? 0) - (a.metrics?.reach ?? 0));

  const handleDownloadPDF = () => {
    exportReportToPDF({
      title: `Monthly Performance Report (${reportMonth})`,
      workspaceName: activeWorkspace.name,
      client: selectedClient,
      dateRangeLabel: reportMonth,
      isDemoData: !hasConnectedInsights,
      kpis: {
        followers: totalFollowers,
        reach: totalReach,
        impressions: totalImpressions,
        engagementRate: avgEng,
        publishedPosts: publishedCount,
        scheduledPosts: scheduledCount,
      },
      analyticsSeries: scopedAnalytics,
      accounts: scopedAccounts,
      topPosts,
      campaigns: scopedCampaigns,
      taskSummary: {
        completed: completedTaskCount,
        pending: pendingTaskCount,
        overdue: overdueTaskCount,
      },
      approvalSummary: {
        pending: pendingApprovalCount,
        approved: approvedCount,
        changesRequested: changesRequestedCount,
      },
    });
    pushToast('PDF report ready', 'Client report downloaded as PDF.', 'success');
  };

  const handleDownloadCSV = () => {
    downloadCSV(
      `planner-report-${selectedClient?.name || 'agency'}-${reportMonth}.csv`,
      ['Post Title', 'Platforms', 'Status', 'Scheduled / Published Date', 'Reach', 'Impressions', 'Likes', 'Comments', 'Shares', 'Saves'],
      scopedPosts.map((p) => [
        p.title || p.caption.slice(0, 40),
        p.platforms.join(' | '),
        p.status,
        p.published_at || p.scheduled_at || '',
        p.metrics?.reach ?? 0,
        p.metrics?.impressions ?? 0,
        p.metrics?.likes ?? 0,
        p.metrics?.comments ?? 0,
        p.metrics?.shares ?? 0,
        p.metrics?.saves ?? 0,
      ])
    );
    pushToast('CSV report ready', 'Post performance summary exported.', 'success');
  };

  const handleSaveAndShareReport = async () => {
    const start = `${reportMonth}-01`;
    const end = `${reportMonth}-28`;
    await generateMonthlyReport({
      company_id: effectiveScopeId === 'all' ? null : effectiveScopeId,
      title: `${selectedClient?.name || activeWorkspace.name} — ${reportMonth} Report`,
      period_start: start,
      period_end: end,
      visible_to_client: visibleToClient,
      summary_json: {
        followers: totalFollowers,
        reach: totalReach,
        impressions: totalImpressions,
        engagement_rate: Number(avgEng.toFixed(2)),
        published_posts: publishedCount,
        scheduled_posts: scheduledCount,
        pending_approvals: pendingApprovalCount,
        approved_posts: approvedCount,
        completed_tasks: completedTaskCount,
        pending_tasks: pendingTaskCount,
        data_source: hasConnectedInsights ? 'connected' : hasManualMetrics ? 'manual' : 'demo',
      },
    });
  };

  return (
    <div className="space-y-6">
      {!isClientPortal && (
        <div className="no-print">
          <SubNavBar
            items={[
              { label: 'Reports', active: true, onClick: () => navigate('reports') },
              { label: 'Analytics', active: false, onClick: () => navigate('analytics') },
            ]}
          />
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="sf-page-title">Monthly Reports & Client Summaries</h2>
          <p className="text-xs text-[#525252] mt-1">
            Generate monthly performance dossiers with task completion, approval summaries, and PDF/CSV exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isClientPortal && (
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="sf-input w-auto px-3 py-1.5 text-xs"
            >
              <option value="all">All Companies</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <input
            type="month"
            value={reportMonth}
            onChange={(e) => setReportMonth(e.target.value)}
            className="sf-input w-auto px-3 py-1.5 text-xs"
          />

          <button onClick={() => window.print()} className="sf-btn-secondary text-xs">
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>

          <button onClick={handleDownloadCSV} className="sf-btn-secondary text-xs">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>

          <button onClick={handleDownloadPDF} className="sf-btn-secondary text-xs">
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>

          {canManageCompany && !isClientPortal && (
            <button onClick={handleSaveAndShareReport} className="sf-btn-primary text-xs">
              <Share2 className="w-3.5 h-3.5" />
              <span>Save & Share Report</span>
            </button>
          )}
        </div>
      </div>

      {canManageCompany && !isClientPortal && (
        <label className="inline-flex items-center gap-2 text-xs text-[#525252] cursor-pointer no-print">
          <input
            type="checkbox"
            checked={visibleToClient}
            onChange={(e) => setVisibleToClient(e.target.checked)}
          />
          <span>Make saved monthly report visible in the Client Portal</span>
        </label>
      )}

      {!hasConnectedInsights && (
        <DemoNoticeBanner
          title={hasManualMetrics ? 'Recorded & Sample Report Attribution' : 'Demonstration Sample Data'}
          description="Live social insights require connected OAuth platform accounts. Clearly labeled sample or manual figures are shown until platform insights sync."
        />
      )}

      {/* Report Dossier */}
      <div className="sf-card overflow-hidden">
        <div className="bg-[#FAFAFA] border-b border-[#E5E5E5] p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-[#171717] uppercase">
              PLANNER • MONTHLY CLIENT REPORT
            </p>
            <h3 className="text-2xl font-semibold text-[#171717] mt-2">
              {selectedClient ? selectedClient.name : activeWorkspace.name}
            </h3>
            <p className="text-xs text-[#525252] mt-1">
              Period: {reportMonth} • Prepared for {selectedClient ? selectedClient.contact_name : 'Agency Leadership'}
            </p>
          </div>
          <Badge variant={hasConnectedInsights ? 'sage' : 'beige'}>
            {hasConnectedInsights ? 'Connected Insights' : hasManualMetrics ? 'Manual Metrics' : 'Demonstration Data'}
          </Badge>
        </div>

        <div className="p-8 space-y-8">
          {/* Engagement Statistics */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#525252] mb-3">
              Reach & Engagement Summary
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5]">
                <p className="text-xs text-[#525252]">Total Audience</p>
                <p className="text-xl font-semibold text-[#171717] mt-1">{formatNumber(totalFollowers)}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5]">
                <p className="text-xs text-[#525252]">Period Reach</p>
                <p className="text-xl font-semibold text-[#171717] mt-1">{formatNumber(totalReach)}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5]">
                <p className="text-xs text-[#525252]">Impressions</p>
                <p className="text-xl font-semibold text-[#171717] mt-1">{formatNumber(totalImpressions)}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5]">
                <p className="text-xs text-[#525252]">Avg. Engagement</p>
                <p className="text-xl font-semibold text-[#171717] mt-1">{avgEng.toFixed(2)}%</p>
              </div>
            </div>
          </div>

          {/* Task Completion & Approval Summaries */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#525252]">
                Approval Summary
              </h4>
              <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                <div>
                  <p className="text-[#737373]">Approved</p>
                  <p className="text-lg font-semibold text-[#171717]">{approvedCount}</p>
                </div>
                <div>
                  <p className="text-[#737373]">Pending Client</p>
                  <p className="text-lg font-semibold text-[#171717]">{pendingApprovalCount}</p>
                </div>
                <div>
                  <p className="text-[#737373]">Revisions</p>
                  <p className="text-lg font-semibold text-[#171717]">{changesRequestedCount}</p>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#525252]">
                Task Completion Summary
              </h4>
              <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                <div>
                  <p className="text-[#737373]">Completed</p>
                  <p className="text-lg font-semibold text-[#171717]">{completedTaskCount}</p>
                </div>
                <div>
                  <p className="text-[#737373]">Open / Active</p>
                  <p className="text-lg font-semibold text-[#171717]">{pendingTaskCount}</p>
                </div>
                <div>
                  <p className="text-[#737373]">Overdue</p>
                  <p className="text-lg font-semibold text-[#991B1B]">{overdueTaskCount}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Platform-Wise Channels */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#525252] mb-3">
              Platform-Wise Channels
            </h4>
            <div className="border border-[#E5E5E5] rounded-xl overflow-hidden">
              <table className="sf-table">
                <thead>
                  <tr>
                    <th>Channel</th>
                    <th>Handle</th>
                    <th>Followers</th>
                    <th>Connection</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedAccounts.map((acc) => (
                    <tr key={acc.id}>
                      <td><PlatformPill platform={acc.platform} /></td>
                      <td className="font-medium text-[#171717]">{acc.handle}</td>
                      <td>{formatNumber(acc.followers_count)}</td>
                      <td>
                        <Badge variant={acc.connection_status === 'connected' ? 'sage' : 'neutral'}>
                          {acc.connection_status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {scopedAccounts.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-xs text-[#525252] py-6">
                        No social accounts in this selection.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Publishing & Top Content */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="p-5 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5]">
              <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#525252] mb-3">
                Content Publishing Summary
              </h4>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#525252]">Published Posts</span>
                  <span className="font-semibold text-[#171717]">{publishedCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525252]">Scheduled Queue</span>
                  <span className="font-semibold text-[#171717]">{scheduledCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525252]">Awaiting Approval</span>
                  <span className="font-semibold text-[#171717]">{pendingApprovalCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525252]">Active Campaigns</span>
                  <span className="font-semibold text-[#171717]">
                    {scopedCampaigns.filter((c) => c.status === 'active').length}
                  </span>
                </div>
              </div>
              <button
                onClick={handleDownloadPDF}
                className="sf-btn-secondary w-full mt-5 py-2 text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Client PDF</span>
              </button>
            </div>

            <div className="lg:col-span-2">
              <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#525252] mb-3">
                Top Performing Posts
              </h4>
              <div className="space-y-2.5">
                {topPosts.slice(0, 4).map((post) => (
                  <div
                    key={post.id}
                    className="p-3.5 rounded-xl border border-[#E5E5E5] flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        {post.platforms.map((pl) => (
                          <PlatformPill key={pl} platform={pl} compact />
                        ))}
                        <PostStatusBadge status={post.status} compact />
                      </div>
                      <p className="text-xs font-medium text-[#171717] truncate">
                        {post.title || post.caption}
                      </p>
                    </div>
                    <div className="text-right shrink-0 text-xs">
                      <p className="font-semibold text-[#171717]">
                        {formatNumber(post.metrics?.reach ?? 0)} reach
                      </p>
                      <p className="text-[11px] text-[#525252]">
                        {formatNumber(post.metrics?.likes ?? 0)} likes
                      </p>
                    </div>
                  </div>
                ))}
                {topPosts.length === 0 && (
                  <p className="text-xs text-[#525252] py-4">No published posts in this scope yet.</p>
                )}
              </div>
            </div>
          </div>

          {/* Saved Reports Archive */}
          {monthlyReports.length > 0 && (
            <div className="pt-4 border-t border-[#E5E5E5] space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#525252]">
                Saved Monthly Reports ({monthlyReports.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {monthlyReports.slice(0, 6).map((rep) => (
                  <div key={rep.id} className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#171717]">{rep.title}</p>
                      <p className="text-[11px] text-[#525252]">
                        {rep.period_start} to {rep.period_end} • Generated by {rep.generated_by_name}
                      </p>
                    </div>
                    <Badge variant={rep.visible_to_client ? 'sage' : 'neutral'}>
                      {rep.visible_to_client ? 'Client Visible' : 'Internal Only'}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
