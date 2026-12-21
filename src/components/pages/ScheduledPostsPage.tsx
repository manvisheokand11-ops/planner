import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORM_LIST } from '../../lib/platforms';
import type { Post, PostStatus, SocialPlatform } from '../../types';
import { Badge, EmptyState, Modal, PlatformPill, SubNavBar } from '../ui/Primitives';
import { PostStatusBadge, PostStatusFilterDropdown } from '../ui/PostStatus';

type ScheduleViewTab = 'posts' | 'queue' | 'logs';

export const ScheduledPostsPage: React.FC = () => {
  const {
    posts,
    clients,
    publishingJobs,
    apiErrorLogs,
    canEditContent,
    navigate,
    duplicatePost,
    reschedulePost,
    cancelPublishingJob,
    retryPublishingJob,
    runDuePublishingJobs,
    deletePost,
    globalSearch,
    pushToast,
  } = useApp();

  const [viewTab, setViewTab] = useState<ScheduleViewTab>('posts');
  const [statusFilter, setStatusFilter] = useState<PostStatus | 'all'>('all');
  const [platformFilter, setPlatformFilter] = useState<SocialPlatform | 'all'>('all');
  const [reschedPost, setReschedPost] = useState<Post | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('10:00');
  const [runningQueue, setRunningQueue] = useState(false);

  const filtered = useMemo(
    () =>
      posts
        .filter((p) => {
          if (statusFilter !== 'all' && p.status !== statusFilter) return false;
          if (platformFilter !== 'all' && !p.platforms.includes(platformFilter)) return false;
          if (
            globalSearch.trim() &&
            !p.caption.toLowerCase().includes(globalSearch.toLowerCase()) &&
            !(p.title || '').toLowerCase().includes(globalSearch.toLowerCase())
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => (b.scheduled_at || b.created_at).localeCompare(a.scheduled_at || a.created_at)),
    [posts, statusFilter, platformFilter, globalSearch]
  );

  const openReschedule = (post: Post) => {
    const d = post.scheduled_at ? new Date(post.scheduled_at) : new Date(Date.now() + 86400000);
    setReschedPost(post);
    setReschedDate(d.toISOString().slice(0, 10));
    setReschedTime(d.toTimeString().slice(0, 5));
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedPost || !reschedDate || !reschedTime) return;
    const iso = new Date(`${reschedDate}T${reschedTime}:00`).toISOString();
    await reschedulePost(reschedPost.id, iso, reschedPost.timezone);
    setReschedPost(null);
  };

  const handleRunQueue = async () => {
    setRunningQueue(true);
    try {
      const processed = await runDuePublishingJobs();
      pushToast(
        'Scheduler check completed',
        processed === 0
          ? 'No due publishing jobs at this time.'
          : `Processed ${processed} due publishing job(s).`,
        'info'
      );
    } finally {
      setRunningQueue(false);
    }
  };

  return (
    <div className="space-y-6">
      <SubNavBar
        items={[
          { label: 'Content Planner', active: false, onClick: () => navigate('planner') },
          { label: 'Create Post', active: false, onClick: () => navigate('create-post') },
          { label: 'Scheduled Posts', active: true, onClick: () => navigate('scheduled-posts') },
          { label: 'Social Accounts', active: false, onClick: () => navigate('social-accounts') },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="sf-page-title">Scheduled Posts & Publishing Queue</h2>
          <p className="text-xs text-[#525252] mt-1">
            Timezone-aware queue with idempotency protection, retries, and official API publishing logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunQueue}
            disabled={runningQueue}
            className="sf-btn-secondary text-xs"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningQueue ? 'Checking Queue...' : 'Process Due Jobs'}</span>
          </button>
          {canEditContent && (
            <button onClick={() => navigate('create-post')} className="sf-btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" />
              <span>Create Post</span>
            </button>
          )}
        </div>
      </div>

      {/* View Switch Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              ['posts', `All Content (${filtered.length})`],
              ['queue', `Publishing Queue (${publishingJobs.length})`],
              ['logs', `Publishing Logs (${apiErrorLogs.filter((l) => l.action === 'publish').length})`],
            ] as [ScheduleViewTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewTab(id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                viewTab === id
                  ? 'bg-[#171717] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] border border-[#E5E5E5] text-[#525252] hover:bg-[#F5F5F5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {viewTab === 'posts' && (
          <div className="flex flex-wrap items-center gap-2">
            <PostStatusFilterDropdown value={statusFilter} onChange={(val) => setStatusFilter(val)} />
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as SocialPlatform | 'all')}
              className="sf-input w-auto px-3 py-1.5 text-xs"
            >
              <option value="all">All Platforms</option>
              {PLATFORM_LIST.map((pl) => (
                <option key={pl.id} value={pl.id}>
                  {pl.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: POSTS TABLE */}
      {viewTab === 'posts' &&
        (filtered.length === 0 ? (
          <EmptyState
            icon={<Calendar className="w-5 h-5" />}
            title="No posts match your filter"
            description="Create a new post or adjust your platform and status filters."
          />
        ) : (
          <div className="sf-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="sf-table">
                <thead>
                  <tr>
                    <th>Content</th>
                    <th>Client</th>
                    <th>Channels</th>
                    <th>Schedule</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((post) => {
                    const client = clients.find((c) => c.id === post.client_id);
                    return (
                      <tr key={post.id}>
                        <td className="max-w-sm">
                          <div className="flex items-center gap-3">
                            {post.media_urls[0] ? (
                              <img
                                src={post.media_urls[0]}
                                alt=""
                                className="w-10 h-10 rounded-lg object-cover border border-[#E5E5E5] shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="font-medium text-[#171717] truncate">
                                {post.title || post.caption.slice(0, 42)}
                              </p>
                              <p className="text-[11px] text-[#525252] line-clamp-1">{post.caption}</p>
                            </div>
                          </div>
                        </td>
                        <td className="text-xs text-[#525252]">{client?.name || 'Agency'}</td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {post.platforms.map((pl) => (
                              <PlatformPill key={pl} platform={pl} compact />
                            ))}
                          </div>
                        </td>
                        <td className="text-xs text-[#525252] whitespace-nowrap">
                          {post.scheduled_at ? (
                            <div>
                              <p>{new Date(post.scheduled_at).toLocaleString()}</p>
                              {post.timezone && (
                                <p className="text-[10px] text-[#737373]">{post.timezone}</p>
                              )}
                            </div>
                          ) : (
                            'Unscheduled'
                          )}
                        </td>
                        <td>
                          <div className="flex flex-col gap-1 items-start">
                            <PostStatusBadge status={post.status} />
                            {post.published_url && (
                              <a
                                href={post.published_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] text-[#171717] underline inline-flex items-center gap-1"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Live URL</span>
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="text-right whitespace-nowrap">
                          {canEditContent && (
                            <div className="inline-flex items-center gap-1">
                              {post.status !== 'published' && (
                                <button
                                  type="button"
                                  onClick={() => openReschedule(post)}
                                  className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#F5F5F5]"
                                  title="Reschedule"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  navigate('create-post', {
                                    id: post.id,
                                    title: post.title || undefined,
                                    caption: post.caption,
                                    hashtags: post.hashtags,
                                    platforms: post.platforms,
                                    content_format: post.content_format,
                                    scheduled_at: post.scheduled_at || undefined,
                                    timezone: post.timezone,
                                    client_id: post.client_id,
                                    campaign_id: post.campaign_id,
                                    media_urls: post.media_urls,
                                    media_type: post.media_type,
                                    first_comment: post.first_comment || '',
                                    assigned_to: post.assigned_to,
                                    internal_notes: post.internal_notes,
                                    requires_client_approval: post.requires_client_approval,
                                  })
                                }
                                className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#F5F5F5]"
                                title="Edit"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => duplicatePost(post.id)}
                                className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#F5F5F5]"
                                title="Duplicate as draft"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => deletePost(post.id)}
                                className="p-1.5 rounded-lg text-[#525252] hover:text-[#991B1B] hover:bg-[#F5ECEC]"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}

      {/* TAB 2: PUBLISHING QUEUE JOBS */}
      {viewTab === 'queue' && (
        <div className="sf-card overflow-hidden">
          {publishingJobs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#525252]">
              No jobs queued yet. Queue an approved post to enqueue timezone-aware auto-publishing.
            </div>
          ) : (
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Post</th>
                  <th>Scheduled For</th>
                  <th>Idempotency Key</th>
                  <th>Attempts</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {publishingJobs.map((job) => {
                  const post = posts.find((p) => p.id === job.post_id);
                  return (
                    <tr key={job.id}>
                      <td>
                        <p className="font-medium text-[#171717]">
                          {post?.title || post?.caption.slice(0, 42) || 'Post'}
                        </p>
                        {job.error_message && (
                          <p className="text-[11px] text-[#991B1B] mt-0.5">{job.error_message}</p>
                        )}
                      </td>
                      <td className="text-xs text-[#525252]">
                        {new Date(job.scheduled_for).toLocaleString()} ({job.timezone})
                      </td>
                      <td className="text-[11px] font-mono text-[#737373] truncate max-w-[160px]">
                        {job.idempotency_key}
                      </td>
                      <td className="text-xs text-[#525252]">{job.attempts}</td>
                      <td>
                        <Badge
                          variant={
                            job.status === 'published'
                              ? 'sage'
                              : job.status === 'failed'
                                ? 'error'
                                : 'neutral'
                          }
                        >
                          {job.status}
                        </Badge>
                      </td>
                      <td className="text-right space-x-1.5">
                        {job.status === 'failed' && (
                          <button
                            type="button"
                            onClick={() => retryPublishingJob(job.id)}
                            className="sf-btn-secondary px-2.5 py-1 text-[11px]"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Retry</span>
                          </button>
                        )}
                        {job.status === 'queued' && (
                          <button
                            type="button"
                            onClick={() => cancelPublishingJob(job.id)}
                            className="sf-btn-secondary px-2.5 py-1 text-[11px] text-[#991B1B]"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 3: PUBLISHING API LOGS */}
      {viewTab === 'logs' && (
        <div className="sf-card overflow-hidden">
          {apiErrorLogs.filter((l) => l.action === 'publish').length === 0 ? (
            <div className="p-8 text-center text-xs text-[#525252]">
              No publishing API events recorded yet.
            </div>
          ) : (
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Status</th>
                  <th>Message</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {apiErrorLogs
                  .filter((l) => l.action === 'publish')
                  .map((log) => (
                    <tr key={log.id}>
                      <td className="capitalize font-medium text-[#171717]">{log.platform}</td>
                      <td>
                        <Badge
                          variant={
                            log.status === 'success'
                              ? 'sage'
                              : log.status === 'error'
                                ? 'error'
                                : 'beige'
                          }
                        >
                          {log.status}
                        </Badge>
                      </td>
                      <td className="text-xs text-[#525252]">{log.message}</td>
                      <td className="text-xs text-[#737373]">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(reschedPost)}
        onClose={() => setReschedPost(null)}
        title="Reschedule Post"
        subtitle={reschedPost?.title || reschedPost?.caption.slice(0, 48)}
      >
        <form onSubmit={handleConfirmReschedule} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">New Date</label>
              <input
                type="date"
                value={reschedDate}
                onChange={(e) => setReschedDate(e.target.value)}
                className="sf-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">New Time</label>
              <input
                type="time"
                value={reschedTime}
                onChange={(e) => setReschedTime(e.target.value)}
                className="sf-input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReschedPost(null)} className="sf-btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary text-xs">
              Save New Schedule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
