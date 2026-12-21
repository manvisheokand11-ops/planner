import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORM_LIST } from '../../lib/platforms';
import { POST_STATUS_STYLES } from '../../lib/postStatus';
import type { Post, PostStatus, SocialPlatform } from '../../types';
import { ConfirmModal, Modal, PlatformPill, SubNavBar } from '../ui/Primitives';
import {
  PostStatusBadge,
  PostStatusFilterDropdown,
  PostStatusLegend,
} from '../ui/PostStatus';

type CalendarViewMode = 'month' | 'week' | 'day' | 'list';

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const ContentPlannerPage: React.FC = () => {
  const {
    posts,
    clients,
    reschedulePost,
    duplicatePost,
    deletePost,
    submitPostForApproval,
    navigate,
    globalSearch,
  } = useApp();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [platformFilter, setPlatformFilter] = useState<SocialPlatform | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<PostStatus | 'all'>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [draggedPostId, setDraggedPostId] = useState<string | null>(null);
  const [previewPost, setPreviewPost] = useState<Post | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const filteredPosts = useMemo(
    () =>
      posts.filter((p) => {
        const query = (localSearch || globalSearch).trim().toLowerCase();
        if (companyFilter !== 'all' && p.client_id !== companyFilter) return false;
        if (platformFilter !== 'all' && !p.platforms.includes(platformFilter)) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (
          query &&
          !p.caption.toLowerCase().includes(query) &&
          !(p.title || '').toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      }),
    [posts, companyFilter, platformFilter, statusFilter, localSearch, globalSearch]
  );

  const postsByDay = useMemo(() => {
    const map: Record<string, Post[]> = {};
    filteredPosts.forEach((p) => {
      const iso = p.scheduled_at || p.published_at || p.created_at;
      const key = toDateKey(new Date(iso));
      if (!map[key]) map[key] = [];
      map[key].push(p);
    });
    return map;
  }, [filteredPosts]);

  const shiftDate = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === 'month') next.setMonth(next.getMonth() + dir);
    else if (viewMode === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursorDate(next);
  };

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const startDate = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const handleDropOnDay = async (targetDate: Date, hour = 10) => {
    if (!draggedPostId) return;
    const post = posts.find((p) => p.id === draggedPostId);
    setDraggedPostId(null);
    if (!post) return;

    const existingTime = post.scheduled_at ? new Date(post.scheduled_at) : null;
    const updated = new Date(targetDate);
    updated.setHours(
      existingTime && viewMode !== 'day' ? existingTime.getHours() : hour,
      existingTime ? existingTime.getMinutes() : 0,
      0,
      0
    );

    await reschedulePost(post.id, updated.toISOString(), post.timezone);
  };

  const openCreateForDate = (d: Date, hour = 10) => {
    const target = new Date(d);
    target.setHours(hour, 0, 0, 0);
    navigate('create-post', { scheduled_at: target.toISOString() });
  };

  const headerTitle =
    viewMode === 'month'
      ? cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : viewMode === 'week'
        ? `Week of ${weekDays[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
        : cursorDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <div className="space-y-5">
      <SubNavBar
        items={[
          { label: 'Content Calendar', active: true, onClick: () => navigate('planner') },
          { label: 'Create Post', active: false, onClick: () => navigate('create-post') },
          { label: 'Scheduled Posts', active: false, onClick: () => navigate('scheduled-posts') },
          { label: 'Approvals', active: false, onClick: () => navigate('approvals') },
          { label: 'Social Accounts', active: false, onClick: () => navigate('social-accounts') },
        ]}
      />
      {/* Toolbar */}
      <div className="sf-card p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-[#FAFAFA] p-1 border border-[#E5E5E5]">
            {(['month', 'week', 'day', 'list'] as CalendarViewMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  viewMode === m
                    ? 'bg-[#FFFFFF] text-[#171717] shadow-xs'
                    : 'text-[#525252] hover:text-[#171717]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button onClick={() => shiftDate(-1)} className="sf-btn-secondary p-1.5">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCursorDate(new Date())}
              className="sf-btn-secondary px-3 py-1.5 text-xs"
            >
              Today
            </button>
            <button onClick={() => shiftDate(1)} className="sf-btn-secondary p-1.5">
              <ChevronRight className="w-4 h-4" />
            </button>
            <h2 className="text-sm font-semibold text-[#171717] ml-2">{headerTitle}</h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#525252] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search posts..."
              className="sf-input pl-8 pr-3 py-1.5 text-xs w-40"
            />
          </div>

          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="sf-input px-3 py-1.5 text-xs"
          >
            <option value="all">All Companies</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as SocialPlatform | 'all')}
            className="sf-input px-3 py-1.5 text-xs"
          >
            <option value="all">All Platforms</option>
            {PLATFORM_LIST.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.label}
              </option>
            ))}
          </select>

          <PostStatusFilterDropdown
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
          />

          <button
            onClick={() => openCreateForDate(cursorDate)}
            className="sf-btn-primary px-3.5 py-1.5 text-xs flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Schedule Post</span>
          </button>
        </div>
      </div>

      {/* Status Legend */}
      <PostStatusLegend />

      {/* MONTHLY VIEW */}
      {viewMode === 'month' && (
        <div className="sf-card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[#E5E5E5] bg-[#F5F5F5]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#525252]">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-[#E5E5E5]">
            {monthDays.map((day) => {
              const key = toDateKey(day);
              const isCurrentMonth = day.getMonth() === cursorDate.getMonth();
              const isToday = key === toDateKey(new Date());
              const dayPosts = postsByDay[key] || [];

              return (
                <div
                  key={key}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDay(day)}
                  className={`min-h-[126px] p-2 transition-colors group ${
                    isCurrentMonth ? 'bg-[#FFFFFF]' : 'bg-[#F5F5F5]/55'
                  } hover:bg-[#EEEEEE]/20`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`w-6 h-6 rounded-full text-xs flex items-center justify-center font-medium ${
                        isToday
                          ? 'bg-[#171717] text-[#FFFFFF]'
                          : isCurrentMonth
                            ? 'text-[#171717]'
                            : 'text-[#525252]'
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    <button
                      onClick={() => openCreateForDate(day)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-[#FAFAFA] text-[#525252] transition-opacity"
                      title="Schedule post on this date"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {dayPosts.map((post) => {
                      const statusStyle = POST_STATUS_STYLES[post.status] ?? POST_STATUS_STYLES.draft;
                      const comp = clients.find((c) => c.id === post.client_id);
                      return (
                        <div
                          key={post.id}
                          draggable
                          onDragStart={() => setDraggedPostId(post.id)}
                          onClick={() => setPreviewPost(post)}
                          style={{ borderLeft: `3px solid ${statusStyle.dot}` }}
                          className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] hover:border-[#171717] cursor-grab active:cursor-grabbing text-[11px] transition-colors shadow-[0_1px_2px_rgba(52,53,47,0.03)]"
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="font-medium text-[#333333] uppercase text-[9px] tracking-wider truncate">
                              {post.platforms[0]}
                            </span>
                            <span className="text-[9px] text-[#525252] shrink-0">
                              {post.scheduled_at
                                ? new Date(post.scheduled_at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : 'TBD'}
                            </span>
                          </div>
                          {comp && (
                            <p className="text-[10px] text-[#525252] truncate mb-0.5">{comp.name}</p>
                          )}
                          <p className="text-[#171717] font-medium line-clamp-2 leading-snug mb-1.5">
                            {post.title || post.caption}
                          </p>
                          <PostStatusBadge status={post.status} compact />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEKLY VIEW */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const key = toDateKey(day);
            const dayPosts = postsByDay[key] || [];
            const isToday = key === toDateKey(new Date());
            return (
              <div
                key={key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnDay(day)}
                className="sf-card p-3.5 min-h-[360px] flex flex-col"
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#E5E5E5]">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#525252]">
                      {day.toLocaleDateString('en-US', { weekday: 'short' })}
                    </p>
                    <p className={`text-sm font-semibold ${isToday ? 'text-[#171717]' : 'text-[#171717]'}`}>
                      {day.getDate()} {day.toLocaleDateString('en-US', { month: 'short' })}
                    </p>
                  </div>
                  <button
                    onClick={() => openCreateForDate(day)}
                    className="p-1.5 rounded-lg bg-[#F5F5F5] hover:bg-[#EEEEEE] text-[#171717]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2 flex-1">
                  {dayPosts.map((post) => {
                    const statusStyle = POST_STATUS_STYLES[post.status] ?? POST_STATUS_STYLES.draft;
                    return (
                      <div
                        key={post.id}
                        draggable
                        onDragStart={() => setDraggedPostId(post.id)}
                        onClick={() => setPreviewPost(post)}
                        style={{ borderLeft: `3px solid ${statusStyle.dot}` }}
                        className="p-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E5E5] hover:border-[#171717] cursor-grab text-xs space-y-1.5 shadow-[0_1px_2px_rgba(52,53,47,0.03)]"
                      >
                        <div className="flex items-center justify-between gap-1 flex-wrap">
                          {post.platforms[0] && <PlatformPill platform={post.platforms[0]} compact />}
                          <PostStatusBadge status={post.status} compact />
                        </div>
                        <p className="text-[#171717] line-clamp-3">{post.caption}</p>
                      </div>
                    );
                  })}
                  {dayPosts.length === 0 && (
                    <p className="text-[11px] text-[#525252] text-center py-8">Drop post here</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DAILY VIEW */}
      {viewMode === 'day' && (
        <div className="sf-card divide-y divide-[#E5E5E5]">
          {[8, 10, 12, 14, 16, 18, 20].map((hr) => {
            const key = toDateKey(cursorDate);
            const slotPosts = (postsByDay[key] || []).filter((p) => {
              const h = p.scheduled_at ? new Date(p.scheduled_at).getHours() : 10;
              return h >= hr && h < hr + 2;
            });
            return (
              <div
                key={hr}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnDay(cursorDate, hr)}
                className="p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#F5F5F5]/50"
              >
                <div className="w-24 shrink-0 flex items-center gap-1.5 text-xs font-medium text-[#525252]">
                  <Clock className="w-3.5 h-3.5 text-[#525252]" />
                  <span>{String(hr).padStart(2, '0')}:00</span>
                </div>
                <div className="flex-1 flex flex-wrap gap-3">
                  {slotPosts.map((post) => {
                    const statusStyle = POST_STATUS_STYLES[post.status] ?? POST_STATUS_STYLES.draft;
                    return (
                      <div
                        key={post.id}
                        draggable
                        onDragStart={() => setDraggedPostId(post.id)}
                        onClick={() => setPreviewPost(post)}
                        style={{ borderLeft: `3px solid ${statusStyle.dot}` }}
                        className="p-3 rounded-xl bg-[#FFFFFF] border border-[#E5E5E5] hover:border-[#171717] cursor-pointer max-w-md space-y-1.5 shadow-[0_1px_2px_rgba(52,53,47,0.03)]"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {post.platforms.map((pl) => (
                            <PlatformPill key={pl} platform={pl} compact />
                          ))}
                          <PostStatusBadge status={post.status} compact />
                        </div>
                        <p className="text-xs text-[#171717]">{post.caption}</p>
                      </div>
                    );
                  })}
                  {slotPosts.length === 0 && (
                    <button
                      onClick={() => openCreateForDate(cursorDate, hr)}
                      className="text-xs text-[#525252] hover:text-[#171717] flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Schedule at {String(hr).padStart(2, '0')}:00</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* LIST VIEW */}
      {viewMode === 'list' && (
        <div className="sf-card overflow-hidden">
          {filteredPosts.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#525252]">No posts match your current filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F5F5F5] border-b border-[#E5E5E5] text-[11px] text-[#525252]">
                    <th className="py-3 px-4 font-medium">Content</th>
                    <th className="py-3 px-4 font-medium">Company</th>
                    <th className="py-3 px-4 font-medium">Platforms</th>
                    <th className="py-3 px-4 font-medium">Scheduled Date</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {filteredPosts.map((post) => {
                    const comp = clients.find((c) => c.id === post.client_id);
                    return (
                      <tr
                        key={post.id}
                        onClick={() => setPreviewPost(post)}
                        className="hover:bg-[#F5F5F5]/70 cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            {post.media_urls[0] && (
                              <img
                                src={post.media_urls[0]}
                                alt=""
                                className="w-9 h-9 rounded-lg object-cover border border-[#E5E5E5] shrink-0"
                              />
                            )}
                            <div className="min-w-0 max-w-xs">
                              <p className="font-medium text-[#171717] truncate">
                                {post.title || post.caption}
                              </p>
                              <p className="text-[11px] text-[#525252] truncate">{post.caption}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#525252] whitespace-nowrap">
                          {comp?.name || 'Workspace'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {post.platforms.map((pl) => (
                              <PlatformPill key={pl} platform={pl} compact />
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#525252] whitespace-nowrap">
                          {post.scheduled_at
                            ? new Date(post.scheduled_at).toLocaleString()
                            : 'Unscheduled'}
                        </td>
                        <td className="py-3 px-4">
                          <PostStatusBadge status={post.status} compact />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setPreviewPost(post)}
                            className="sf-btn-secondary px-2.5 py-1 text-[11px]"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Preview / Quick Edit Modal */}
      <Modal
        open={Boolean(previewPost)}
        onClose={() => setPreviewPost(null)}
        title="Scheduled Post Preview"
        subtitle={
          previewPost?.scheduled_at
            ? `Scheduled for ${new Date(previewPost.scheduled_at).toLocaleString()}`
            : 'Draft content'
        }
      >
        {previewPost && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {previewPost.platforms.map((pl) => (
                <PlatformPill key={pl} platform={pl} />
              ))}
              <PostStatusBadge status={previewPost.status} />
            </div>
            {previewPost.media_urls[0] && (
              <img
                src={previewPost.media_urls[0]}
                alt=""
                className="w-full max-h-60 object-cover rounded-xl border border-[#E5E5E5]"
              />
            )}
            <p className="text-sm text-[#171717] whitespace-pre-wrap">{previewPost.caption}</p>
            {previewPost.hashtags.length > 0 && (
              <p className="text-xs text-[#171717]">{previewPost.hashtags.join(' ')}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E5E5]">
              <button
                onClick={() => setDeleteTargetId(previewPost.id)}
                className="px-3 py-2 rounded-lg text-xs text-[#991B1B] hover:bg-[#F5ECEC] flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
              <div className="flex items-center gap-2">
                {(previewPost.status === 'draft' || previewPost.status === 'changes_requested') && (
                  <button
                    type="button"
                    onClick={async () => {
                      await submitPostForApproval(previewPost.id);
                      setPreviewPost(null);
                    }}
                    className="sf-btn-secondary px-3.5 py-2 text-xs"
                  >
                    Submit for Approval
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await duplicatePost(previewPost.id);
                    setPreviewPost(null);
                  }}
                  className="sf-btn-secondary px-3 py-2 text-xs"
                >
                  Duplicate
                </button>
                <button
                  onClick={() => {
                    const p = previewPost;
                    setPreviewPost(null);
                    navigate('create-post', {
                      id: p.id,
                      title: p.title || undefined,
                      caption: p.caption,
                      hashtags: p.hashtags,
                      platforms: p.platforms,
                      content_format: p.content_format,
                      scheduled_at: p.scheduled_at || undefined,
                      timezone: p.timezone,
                      client_id: p.client_id,
                      campaign_id: p.campaign_id,
                      media_urls: p.media_urls,
                      media_type: p.media_type,
                      first_comment: p.first_comment || '',
                      assigned_to: p.assigned_to,
                      internal_notes: p.internal_notes,
                      requires_client_approval: p.requires_client_approval,
                    });
                  }}
                  className="sf-btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit in Post Studio</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) {
            await deletePost(deleteTargetId);
            setPreviewPost(null);
          }
        }}
        title="Delete post"
        description="Are you sure you want to remove this post from the content schedule? This cannot be undone."
        confirmLabel="Delete Post"
      />
    </div>
  );
};
