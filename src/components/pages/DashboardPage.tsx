import React, { useMemo } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileBarChart,
  Plus,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import type { DateRangePreset } from '../../types';
import { Badge, PlatformPill } from '../ui/Primitives';
import { PostStatusBadge } from '../ui/PostStatus';

export const DashboardPage: React.FC = () => {
  const {
    user,
    currentTeamMember,
    posts,
    allWorkspacePosts,
    tasks,
    allWorkspaceTasks,
    socialAccounts,
    analyticsSeries,
    teamMembers,
    activityLogs,
    notifications,
    clients,
    activeClientId,
    setActiveClientId,
    setSelectedClientDetailId,
    dateRange,
    setDateRange,
    viewAsClientId,
    isSuperAdmin,
    navigate,
    navigateToTasks,
    canEditContent,
  } = useApp();

  const todayStr = new Date().toISOString().slice(0, 10);
  const formattedToday = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const activeCompany = clients.find((c) => c.id === activeClientId) || null;

  const rawDisplayName =
    user.full_name?.trim() || currentTeamMember?.full_name?.trim() || '';
  const welcomeTitle = rawDisplayName ? `Welcome back, ${rawDisplayName}` : 'Welcome back';

  const pendingTasks = useMemo(() => tasks.filter((t) => t.status !== 'done'), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.status === 'done'), [tasks]);
  const pendingApprovalPosts = useMemo(
    () => posts.filter((p) => p.status === 'pending_approval'),
    [posts]
  );

  const upcomingContent = useMemo(
    () =>
      [...posts]
        .filter((p) => ['scheduled', 'approved', 'pending_approval', 'draft'].includes(p.status))
        .sort((a, b) =>
          (a.scheduled_at || a.created_at).localeCompare(b.scheduled_at || b.created_at)
        )
        .slice(0, 5),
    [posts]
  );

  const upcomingTasks = useMemo(
    () =>
      [...pendingTasks]
        .sort((a, b) => (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31'))
        .slice(0, 5),
    [pendingTasks]
  );

  const hasConnectedAccounts = useMemo(
    () =>
      socialAccounts.some((acc) => acc.connection_status === 'connected') &&
      analyticsSeries.some((pt) => pt.source === 'connected'),
    [socialAccounts, analyticsSeries]
  );

  const chartSeries = useMemo(() => {
    const sliceLen = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90;
    const companyScoped = analyticsSeries.filter(
      (pt) => activeClientId === 'all' || !pt.client_id || pt.client_id === activeClientId
    );
    return companyScoped.slice(-sliceLen).map((pt) => ({
      date: pt.date.slice(5),
      impressions: pt.impressions,
      engagement: pt.likes + pt.comments + pt.shares + pt.saves,
      clicks: pt.link_clicks,
    }));
  }, [analyticsSeries, dateRange, activeClientId]);

  const summaryCards = [
    {
      label: 'Active Companies',
      value: activeCompany ? '1' : String(clients.length),
      context: activeCompany ? activeCompany.name : `${clients.length} active workspaces`,
      onClick: () => navigate('clients'),
    },
    {
      label: 'Total Posts',
      value: String(posts.length),
      context: `${posts.filter((p) => p.status === 'scheduled').length} scheduled · ${pendingApprovalPosts.length} awaiting review`,
      onClick: () => navigate('planner'),
    },
    {
      label: 'Pending Tasks',
      value: String(pendingTasks.length),
      context: `${pendingTasks.filter((t) => t.due_date && t.due_date < todayStr).length} overdue`,
      onClick: () => navigateToTasks({ status: 'todo' }),
    },
    {
      label: 'Completed Tasks',
      value: String(completedTasks.length),
      context: 'Delivered across workspace',
      onClick: () => navigateToTasks({ status: 'done' }),
    },
  ];

  const teamWorkload = useMemo(() => {
    return teamMembers
      .filter((m) => m.status !== 'deactivated')
      .map((member) => {
        const memberTasks = tasks.filter((t) => t.assigned_to === member.id);
        const openCount = memberTasks.filter((t) => t.status !== 'done').length;
        const doneCount = memberTasks.filter((t) => t.status === 'done').length;
        return {
          member,
          openCount,
          doneCount,
          total: memberTasks.length,
        };
      });
  }, [teamMembers, tasks]);

  const recentFeed = useMemo(() => {
    const logItems = activityLogs.slice(0, 5).map((log) => ({
      id: log.id,
      title: `${log.actor_name} ${log.action} ${log.entity_label}`,
      time: log.created_at,
      tag: log.entity_type,
    }));
    const notifItems = notifications
      .filter((n) => !n.read)
      .slice(0, 2)
      .map((n) => ({
        id: n.id,
        title: `${n.title}: ${n.description}`,
        time: n.created_at,
        tag: 'Alert',
      }));
    return [...notifItems, ...logItems]
      .sort((a, b) => b.time.localeCompare(a.time))
      .slice(0, 6);
  }, [activityLogs, notifications]);

  const taskStatusLabel: Record<string, { label: string; variant: 'beige' | 'sage' | 'neutral' | 'error' }> = {
    todo: { label: 'To Do', variant: 'beige' },
    in_progress: { label: 'In Progress', variant: 'neutral' },
    review: { label: 'In Review', variant: 'beige' },
    done: { label: 'Completed', variant: 'sage' },
  };

  return (
    <div className="space-y-6">
      {/* Header Row with Date, Operational Summary, Filters, Quick Action, Reports Shortcut */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#525252]">
            {formattedToday}
          </p>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#171717] tracking-tight mt-0.5">
            {welcomeTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#525252] mt-1">
            {activeCompany
              ? `Operational view for ${activeCompany.name} (${activeCompany.industry}) — ${pendingTasks.length} open tasks and ${pendingApprovalPosts.length} pending approvals.`
              : `Managing ${clients.length} active companies with ${pendingTasks.length} open tasks, ${pendingApprovalPosts.length} pending approvals, and ${posts.length} posts.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeClientId}
            disabled={Boolean(viewAsClientId)}
            onChange={(e) => setActiveClientId(e.target.value)}
            className="sf-input px-3 py-2 text-xs font-medium disabled:opacity-80"
            aria-label="Workspace company filter"
          >
            <option value="all">All Companies</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangePreset)}
            className="sf-input px-3 py-2 text-xs font-medium"
            aria-label="Dashboard date range"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="12m">Last 12 months</option>
          </select>

          <button
            type="button"
            onClick={() => navigate('reports')}
            className="sf-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <FileBarChart className="w-3.5 h-3.5 text-[#525252]" />
            <span>Reports</span>
          </button>

          {canEditContent && (
            <button
              type="button"
              onClick={() => navigate('create-post')}
              className="sf-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Post</span>
            </button>
          )}
        </div>
      </div>

      {/* Four Clickable Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className="sf-card p-5 text-left hover:border-[#171717]/60 transition-colors group"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#525252]">{card.label}</p>
              <ArrowRight className="w-3.5 h-3.5 text-[#525252] group-hover:text-[#171717] transition-colors" />
            </div>
            <p className="text-2xl font-semibold text-[#171717] tracking-tight mt-2">
              {card.value}
            </p>
            <p className="text-[11px] text-[#525252] mt-1.5 truncate">{card.context}</p>
          </button>
        ))}
      </div>

      {/* Company Performance Overview Line Chart */}
      <div className="sf-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[#171717]">Company Performance Overview</h3>
              <Badge variant={hasConnectedAccounts ? 'sage' : 'beige'}>
                {hasConnectedAccounts ? 'Connected Platform Data' : 'Demo / Manual Sample Data'}
              </Badge>
            </div>
            <p className="text-xs text-[#525252] mt-1">
              Impressions & engagement trend across {activeCompany ? activeCompany.name : 'all active companies'}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('analytics')}
            className="text-xs font-medium text-[#171717] hover:text-[#333333] inline-flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Open Full Analytics</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#525252' }}
                axisLine={{ stroke: '#E5E5E5' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#525252' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E5E5E5',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#171717',
                }}
              />
              <Line
                type="monotone"
                dataKey="impressions"
                name="Impressions"
                stroke="#171717"
                strokeWidth={2}
                dot={{ r: 3, fill: '#171717' }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="engagement"
                name="Engagement"
                stroke="#737373"
                strokeWidth={2}
                dot={{ r: 3, fill: '#737373' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Company Overview Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#171717]">Company Overview</h3>
          <button
            type="button"
            onClick={() => navigate('clients')}
            className="text-xs text-[#171717] hover:text-[#333333] font-medium"
          >
            All Companies
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(activeCompany ? [activeCompany] : clients).map((comp) => {
            const compAccounts = socialAccounts.filter((a) => a.client_id === comp.id);
            const compPosts = allWorkspacePosts.filter((p) => p.client_id === comp.id);
            const scheduledCount = compPosts.filter((p) => p.status === 'scheduled').length;
            const publishedCount = compPosts.filter((p) => p.status === 'published').length;
            const compApprovals = compPosts.filter((p) => p.status === 'pending_approval').length;
            const compTasks = allWorkspaceTasks.filter((t) => t.client_id === comp.id);
            const compPending = compTasks.filter((t) => t.status !== 'done');
            const nextDeadline = compPending
              .filter((t) => t.due_date)
              .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))[0];

            return (
              <div key={comp.id} className="sf-card p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-[10px] bg-[#EEEEEE] border border-[#D4D4D4] flex items-center justify-center text-xs font-semibold text-[#333333] overflow-hidden shrink-0">
                      {comp.logo_url ? (
                        <img src={comp.logo_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        comp.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-[#171717] truncate">{comp.name}</h4>
                      <p className="text-xs text-[#525252] truncate">{comp.industry}</p>
                    </div>
                  </div>
                  <Badge variant="neutral">{compAccounts.length} ch</Badge>
                </div>

                <div className="grid grid-cols-3 gap-y-2.5 gap-x-2 pt-3 border-t border-[#E5E5E5] text-xs">
                  <div>
                    <p className="text-[11px] text-[#525252]">Scheduled</p>
                    <p className="font-semibold text-[#171717] mt-0.5">{scheduledCount}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#525252]">Published</p>
                    <p className="font-semibold text-[#171717] mt-0.5">{publishedCount}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#525252]">Approvals</p>
                    <p className="font-semibold text-[#44403C] mt-0.5">{compApprovals}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#525252]">Open Tasks</p>
                    <p className="font-semibold text-[#171717] mt-0.5">{compPending.length}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[11px] text-[#525252]">Next Deadline</p>
                    <p className="font-medium text-[#171717] mt-0.5 truncate">
                      {nextDeadline?.due_date || 'No pending deadline'}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E5E5E5] flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (!viewAsClientId) setActiveClientId(comp.id);
                      setSelectedClientDetailId(comp.id);
                      navigate('clients');
                    }}
                    className="text-xs font-medium text-[#171717] hover:text-[#333333] inline-flex items-center gap-1"
                  >
                    <span>View Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Balanced Two-Column Operational Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Upcoming Content & Upcoming Tasks */}
        <div className="lg:col-span-7 space-y-5">
          {/* Upcoming Content */}
          <div className="sf-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171717]">Upcoming Content</h3>
              <button
                type="button"
                onClick={() => navigate('planner')}
                className="text-xs text-[#171717] hover:text-[#333333] font-medium inline-flex items-center gap-1"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Open Calendar</span>
              </button>
            </div>

            {upcomingContent.length === 0 ? (
              <p className="text-xs text-[#525252] py-6 text-center">No upcoming scheduled posts.</p>
            ) : (
              <div className="divide-y divide-[#E5E5E5]">
                {upcomingContent.map((post) => {
                  const comp = clients.find((c) => c.id === post.client_id);
                  return (
                    <div
                      key={post.id}
                      onClick={() => navigate('planner')}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F5F5F5]/70 rounded-lg px-2 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] overflow-hidden shrink-0 flex items-center justify-center">
                          {post.media_urls[0] ? (
                            <img src={post.media_urls[0]} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <Calendar className="w-4 h-4 text-[#525252]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#171717] truncate">
                            {post.title || post.caption}
                          </p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="text-[11px] text-[#525252] truncate">
                              {comp?.name || 'Workspace'}
                            </span>
                            {post.platforms.slice(0, 2).map((pl) => (
                              <PlatformPill key={pl} platform={pl} />
                            ))}
                            {post.scheduled_at && (
                              <span className="text-[10px] text-[#525252]">
                                {new Date(post.scheduled_at).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <PostStatusBadge status={post.status} compact />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Tasks */}
          <div className="sf-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171717]">Upcoming Tasks</h3>
              <button
                type="button"
                onClick={() => navigate('tasks')}
                className="text-xs text-[#171717] hover:text-[#333333] font-medium"
              >
                View All Tasks
              </button>
            </div>

            {upcomingTasks.length === 0 ? (
              <p className="text-xs text-[#525252] py-6 text-center">No upcoming tasks.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E5E5] text-[11px] text-[#525252]">
                      <th className="pb-2.5 font-medium">Task</th>
                      <th className="pb-2.5 font-medium">Company</th>
                      <th className="pb-2.5 font-medium">Assignee</th>
                      <th className="pb-2.5 font-medium">Due Date</th>
                      <th className="pb-2.5 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E5]">
                    {upcomingTasks.map((task) => {
                      const comp = clients.find((c) => c.id === task.client_id);
                      const member = teamMembers.find((m) => m.id === task.assigned_to);
                      const isOverdue = task.due_date && task.due_date < todayStr;
                      const st = taskStatusLabel[task.status] ?? taskStatusLabel.todo;

                      return (
                        <tr
                          key={task.id}
                          onClick={() => navigate('tasks')}
                          className="hover:bg-[#F5F5F5] cursor-pointer"
                        >
                          <td className="py-3 pr-3 font-medium text-[#171717] max-w-[200px] truncate">
                            {task.title}
                          </td>
                          <td className="py-3 pr-3 text-[#525252] whitespace-nowrap">
                            {comp?.name || 'General'}
                          </td>
                          <td className="py-3 pr-3 text-[#171717] whitespace-nowrap">
                            {member?.full_name || 'Unassigned'}
                          </td>
                          <td
                            className={`py-3 pr-3 whitespace-nowrap ${
                              isOverdue ? 'text-[#991B1B] font-medium' : 'text-[#525252]'
                            }`}
                          >
                            {task.due_date || '—'}
                          </td>
                          <td className="py-3 text-right">
                            <Badge variant={isOverdue ? 'error' : st.variant}>
                              {isOverdue ? 'Overdue' : st.label}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Pending Approvals, Team Workload, Recent Activity */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pending Approvals */}
          <div className="sf-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#171717]">Pending Approvals</h3>
                <Badge variant={pendingApprovalPosts.length > 0 ? 'beige' : 'sage'}>
                  {pendingApprovalPosts.length}
                </Badge>
              </div>
              <button
                type="button"
                onClick={() => navigate('approvals')}
                className="text-xs text-[#171717] hover:text-[#333333] font-medium"
              >
                Open Queue
              </button>
            </div>

            {pendingApprovalPosts.length === 0 ? (
              <div className="py-4 text-center text-xs text-[#525252] flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#5C6F63]" />
                <span>All submitted posts have been reviewed.</span>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E5E5]">
                {pendingApprovalPosts.slice(0, 4).map((post) => {
                  const comp = clients.find((c) => c.id === post.client_id);
                  return (
                    <div
                      key={post.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#171717] truncate">
                          {post.title || post.caption}
                        </p>
                        <p className="text-[11px] text-[#525252] mt-0.5 truncate">
                          {comp?.name || 'Workspace'} · Submitted by {post.submitted_by_name || 'Creator'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('approvals')}
                        className="sf-btn-secondary px-2.5 py-1 text-[11px] shrink-0"
                      >
                        Review
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Team Workload Panel (Clickable to member's task list) */}
          <div className="sf-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171717]">Team Workload</h3>
              <button
                type="button"
                onClick={() => navigate('team')}
                className="text-xs text-[#171717] hover:text-[#333333] font-medium"
              >
                Manage Team
              </button>
            </div>

            <div className="space-y-2.5">
              {teamWorkload.map(({ member, openCount, doneCount, total }) => {
                const completionPct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => navigateToTasks({ memberId: member.id })}
                    className="w-full p-2.5 rounded-xl bg-[#F5F5F5]/70 border border-[#E5E5E5] hover:border-[#171717]/60 text-left transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#171717] truncate">{member.full_name}</span>
                      <span className="text-[11px] text-[#525252] shrink-0">
                        {openCount} open · {doneCount} done
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#E5E5E5] rounded-full mt-2 overflow-hidden">
                      <div
                        className="h-full bg-[#171717] rounded-full transition-all"
                        style={{ width: `${completionPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="sf-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171717]">Recent Activity</h3>
              <button
                type="button"
                onClick={() =>
                  navigate(isSuperAdmin && !viewAsClientId ? 'super-admin' : 'notifications')
                }
                className="text-xs text-[#171717] hover:text-[#333333] font-medium"
              >
                View Activity Log
              </button>
            </div>
            <div className="space-y-3">
              {recentFeed.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#171717] mt-1.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[#171717] line-clamp-2">{item.title}</p>
                      <p className="text-[11px] text-[#525252] mt-0.5">
                        {new Date(item.time).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Badge variant="neutral">{item.tag}</Badge>
                </div>
              ))}
              {recentFeed.length === 0 && (
                <p className="text-xs text-[#525252] py-4 text-center">No recent activity.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
