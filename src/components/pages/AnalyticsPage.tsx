import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, Plus, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { downloadCSV, exportReportToPDF } from '../../lib/exportUtils';
import { PLATFORM_LIST, formatNumber } from '../../lib/platforms';
import type { SocialPlatform } from '../../types';
import { Badge, DemoNoticeBanner, Modal, PlatformPill, SubNavBar } from '../ui/Primitives';
import { PostStatusBadge } from '../ui/PostStatus';

export const AnalyticsPage: React.FC = () => {
  const {
    analyticsSeries,
    socialAccounts,
    posts,
    campaigns,
    tasks,
    activeWorkspace,
    clients,
    activeClientId,
    dateRange,
    setDateRange,
    canEditContent,
    recordManualAnalytics,
    refreshSocialAnalytics,
    navigate,
    pushToast,
  } = useApp();

  const [platformFilter, setPlatformFilter] = useState<SocialPlatform | 'all'>('all');
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    followers: 0,
    reach: 0,
    impressions: 0,
    engagement_rate: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
    video_views: 0,
    profile_visits: 0,
    link_clicks: 0,
  });

  const hasConnectedInsights = analyticsSeries.some((pt) => pt.source === 'connected');
  const hasManualMetrics = analyticsSeries.some((pt) => pt.source === 'manual');
  const dataSourceLabel = hasConnectedInsights
    ? 'Connected Platform Insights'
    : hasManualMetrics
      ? 'Manually Recorded Metrics'
      : 'Demonstration Sample Data';

  const activeClient = clients.find((c) => c.id === activeClientId) || null;

  const filteredSeries = useMemo(() => {
    const count = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : 365;
    return analyticsSeries
      .filter(
        (pt) =>
          (platformFilter === 'all' || pt.platform === 'all' || pt.platform === platformFilter) &&
          (activeClientId === 'all' || !pt.client_id || pt.client_id === activeClientId)
      )
      .slice(-count);
  }, [analyticsSeries, dateRange, platformFilter, activeClientId]);

  const totals = useMemo(() => {
    const reach = filteredSeries.reduce((s, d) => s + d.reach, 0);
    const impressions = filteredSeries.reduce((s, d) => s + d.impressions, 0);
    const likes = filteredSeries.reduce((s, d) => s + d.likes, 0);
    const comments = filteredSeries.reduce((s, d) => s + d.comments, 0);
    const shares = filteredSeries.reduce((s, d) => s + d.shares, 0);
    const saves = filteredSeries.reduce((s, d) => s + d.saves, 0);
    const profile_visits = filteredSeries.reduce((s, d) => s + d.profile_visits, 0);
    const link_clicks = filteredSeries.reduce((s, d) => s + d.link_clicks, 0);
    const video_views = filteredSeries.reduce((s, d) => s + (d.video_views ?? 0), 0);
    const engagementRate = filteredSeries.length
      ? filteredSeries.reduce((s, d) => s + d.engagement_rate, 0) / filteredSeries.length
      : 0;
    return {
      followers: socialAccounts
        .filter((a) => platformFilter === 'all' || a.platform === platformFilter)
        .reduce((s, a) => s + a.followers_count, 0),
      reach,
      impressions,
      engagementRate,
      likes,
      comments,
      shares,
      saves,
      video_views,
      profile_visits,
      link_clicks,
    };
  }, [filteredSeries, socialAccounts, platformFilter]);

  const bestPosts = useMemo(
    () =>
      posts
        .filter(
          (p) =>
            p.status === 'published' &&
            (platformFilter === 'all' || p.platforms.includes(platformFilter))
        )
        .sort((a, b) => (b.metrics?.reach ?? 0) - (a.metrics?.reach ?? 0)),
    [posts, platformFilter]
  );

  const platformComparisonData = useMemo(() => {
    return PLATFORM_LIST.map((meta) => {
      const matchingAccounts = socialAccounts.filter((a) => a.platform === meta.id);
      const followers = matchingAccounts.reduce((s, a) => s + a.followers_count, 0);
      const postCount = posts.filter((p) => p.platforms.includes(meta.id)).length;
      return {
        name: meta.label,
        followers,
        posts: postCount,
      };
    }).filter((d) => d.followers > 0 || d.posts > 0);
  }, [socialAccounts, posts]);

  const handleExportCSV = () => {
    downloadCSV(
      `planner-analytics-${dateRange}.csv`,
      ['Date', 'Followers', 'Reach', 'Impressions', 'Engagement Rate %', 'Likes', 'Comments', 'Shares', 'Saves', 'Profile Visits', 'Link Clicks', 'Source'],
      filteredSeries.map((d) => [
        d.date,
        d.followers,
        d.reach,
        d.impressions,
        d.engagement_rate,
        d.likes,
        d.comments,
        d.shares,
        d.saves,
        d.profile_visits,
        d.link_clicks,
        d.source === 'connected'
          ? 'Connected Platform Insights'
          : d.source === 'manual'
            ? 'Manually Recorded'
            : 'Demonstration Sample Data',
      ])
    );
    pushToast('CSV exported', 'Analytics dataset downloaded.', 'success');
  };

  const handleExportPDF = () => {
    exportReportToPDF({
      title: 'Analytics Performance Overview',
      workspaceName: activeWorkspace.name,
      client: activeClient,
      dateRangeLabel: dateRange.toUpperCase(),
      isDemoData: !hasConnectedInsights,
      kpis: {
        followers: totals.followers,
        reach: totals.reach,
        impressions: totals.impressions,
        engagementRate: totals.engagementRate,
        publishedPosts: posts.filter((p) => p.status === 'published').length,
        scheduledPosts: posts.filter((p) => p.status === 'scheduled').length,
      },
      analyticsSeries: filteredSeries,
      accounts: socialAccounts,
      topPosts: bestPosts,
      campaigns,
      taskSummary: {
        completed: tasks.filter((t) => t.status === 'done').length,
        pending: tasks.filter((t) => t.status !== 'done').length,
        overdue: tasks.filter((t) => t.status !== 'done' && t.due_date && t.due_date < new Date().toISOString().slice(0, 10)).length,
      },
      approvalSummary: {
        pending: posts.filter((p) => p.status === 'pending_approval').length,
        approved: posts.filter((p) => p.status === 'approved' || p.status === 'ready_to_publish').length,
        changesRequested: posts.filter((p) => p.status === 'changes_requested').length,
      },
    });
    pushToast('PDF exported', 'Formatted PDF report downloaded.', 'success');
  };

  const metricGrid = [
    ['Follower Count', formatNumber(totals.followers)],
    ['Reach', formatNumber(totals.reach)],
    ['Impressions', formatNumber(totals.impressions)],
    ['Engagement Rate', `${totals.engagementRate.toFixed(2)}%`],
    ['Likes', formatNumber(totals.likes)],
    ['Comments', formatNumber(totals.comments)],
    ['Shares', formatNumber(totals.shares)],
    ['Saves / Video Views', `${formatNumber(totals.saves)} / ${formatNumber(totals.video_views)}`],
    ['Profile Visits', formatNumber(totals.profile_visits)],
    ['Link Clicks', formatNumber(totals.link_clicks)],
  ];

  return (
    <div className="space-y-6">
      <SubNavBar
        items={[
          { label: 'Reports', active: false, onClick: () => navigate('reports') },
          { label: 'Analytics', active: true, onClick: () => navigate('analytics') },
        ]}
      />
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="sf-page-title">Performance Analytics</h2>
            <Badge variant={hasConnectedInsights ? 'sage' : hasManualMetrics ? 'neutral' : 'beige'}>
              {dataSourceLabel}
            </Badge>
          </div>
          <p className="text-xs text-[#81766B] mt-1">
            Official API insights when connected, manually entered metrics, or clearly labeled demonstration samples.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refreshSocialAnalytics()}
            className="sf-btn-secondary text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync Insights</span>
          </button>
          {canEditContent && (
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="sf-btn-secondary text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Manual Metrics</span>
            </button>
          )}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
            className="sf-input w-auto px-3 py-1.5 text-xs"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="12m">Last 12 months</option>
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as SocialPlatform | 'all')}
            className="sf-input px-3 py-2 text-xs"
          >
            <option value="all">All Platforms</option>
            {PLATFORM_LIST.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            onClick={handleExportCSV}
            className="sf-btn-secondary px-3.5 py-2 text-xs flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#81766B]" />
            <span>CSV Export</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="sf-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF Export</span>
          </button>
        </div>
      </div>

      {!hasConnectedInsights && (
        <DemoNoticeBanner
          title={hasManualMetrics ? 'Mixed / Manual & Sample Attribution' : 'Demonstration Sample Data'}
          description="Official API insights are currently unavailable because no platform OAuth tokens are active on this host. Connect accounts via OAuth or log verified manual metrics."
        />
      )}

      {/* 10 Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {metricGrid.map(([label, val]) => (
          <div key={label} className="sf-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#81766B]">{label}</p>
            <p className="text-xl font-semibold text-[#302720] mt-2">{val}</p>
          </div>
        ))}
      </div>

      {/* Follower Growth & Engagement Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="sf-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#302720]">Follower Growth</h3>
              <p className="text-xs text-[#81766B]">Net audience trajectory ({dataSourceLabel})</p>
            </div>
            <Download className="w-4 h-4 text-[#81766B]" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredSeries} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D8CCBB" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#81766B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={['auto', 'auto']} tick={{ fill: '#81766B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFDF7',
                    border: '1px solid #D8CCBB',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#302720',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="followers"
                  name="Total Followers"
                  stroke="#49372F"
                  strokeWidth={2.2}
                  dot={{ r: 3, fill: '#49372F' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sf-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#302720]">Reach & Impressions</h3>
              <p className="text-xs text-[#81766B]">Visibility vs. total impressions ({dataSourceLabel})</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={filteredSeries} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D8CCBB" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#81766B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#81766B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFDF7',
                    border: '1px solid #D8CCBB',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#302720',
                  }}
                />
                <Area type="monotone" dataKey="impressions" stroke="#B99A72" fill="#EAE1D2" fillOpacity={0.75} />
                <Area type="monotone" dataKey="reach" stroke="#49372F" fill="#806451" fillOpacity={0.28} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Platform Comparison & Best Performing Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="sf-card p-6">
          <h3 className="text-sm font-semibold text-[#302720] mb-1">Platform Comparison</h3>
          <p className="text-xs text-[#81766B] mb-4">Followers & content volume</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformComparisonData} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#D8CCBB" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#81766B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" tick={{ fill: '#302720', fontSize: 11 }} axisLine={false} tickLine={false} width={75} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFDF7',
                    border: '1px solid #D8CCBB',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#302720',
                  }}
                />
                <Bar dataKey="followers" name="Followers" fill="#806451" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sf-card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#302720]">Best Performing Content</h3>
              <p className="text-xs text-[#81766B]">Ranked by organic reach ({dataSourceLabel})</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#D8CCBB] text-[11px] uppercase tracking-wider text-[#81766B]">
                  <th className="pb-2.5 font-medium">Post</th>
                  <th className="pb-2.5 font-medium">Channels</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium text-right">Reach</th>
                  <th className="pb-2.5 font-medium text-right">Likes</th>
                  <th className="pb-2.5 font-medium text-right">Saves</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8CCBB] text-xs">
                {bestPosts.map((post) => (
                  <tr key={post.id} className="hover:bg-[#F5F0E6]/60">
                    <td className="py-3 pr-4 max-w-xs">
                      <p className="font-medium text-[#302720] truncate">
                        {post.title || post.caption}
                      </p>
                      <p className="text-[11px] text-[#81766B] truncate">{post.caption}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex gap-1">
                        {post.platforms.map((pl) => (
                          <PlatformPill key={pl} platform={pl} compact />
                        ))}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <PostStatusBadge status={post.status} compact />
                    </td>
                    <td className="py-3 text-right font-medium text-[#302720]">
                      {formatNumber(post.metrics?.reach ?? 0)}
                    </td>
                    <td className="py-3 text-right text-[#81766B]">
                      {formatNumber(post.metrics?.likes ?? 0)}
                    </td>
                    <td className="py-3 text-right text-[#81766B]">
                      {formatNumber(post.metrics?.saves ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Log Manual Metrics Modal */}
      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Log Manual Analytics Entry"
        subtitle="Record verified manual metrics when official platform OAuth insights are unavailable."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await recordManualAnalytics({
              ...manualForm,
              client_id: activeClientId !== 'all' && activeClientId !== 'none' ? activeClientId : null,
              platform: platformFilter,
            });
            setManualOpen(false);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#302720] mb-1">Date</label>
              <input
                type="date"
                required
                value={manualForm.date}
                onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })}
                className="sf-input"
              />
            </div>
            {(
              [
                ['followers', 'Followers'],
                ['reach', 'Reach'],
                ['impressions', 'Impressions'],
                ['engagement_rate', 'Eng. Rate (%)'],
                ['likes', 'Likes'],
                ['comments', 'Comments'],
                ['shares', 'Shares'],
                ['saves', 'Saves'],
                ['video_views', 'Video Views'],
                ['profile_visits', 'Profile Visits'],
                ['link_clicks', 'Link Clicks'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] font-medium text-[#302720] mb-1">{label}</label>
                <input
                  type="number"
                  step={key === 'engagement_rate' ? '0.01' : '1'}
                  min={0}
                  value={manualForm[key]}
                  onChange={(e) => setManualForm({ ...manualForm, [key]: Number(e.target.value) })}
                  className="sf-input"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setManualOpen(false)} className="sf-btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary text-xs">
              Save Manual Metrics
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
