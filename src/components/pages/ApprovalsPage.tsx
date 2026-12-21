import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  History,
  MessageSquare,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { useApp, type ApprovalReviewDecision } from '../../context/AppContext';
import type { Post, PostStatus } from '../../types';
import { Badge, EmptyState, Modal, PlatformPill } from '../ui/Primitives';
import { PostStatusBadge } from '../ui/PostStatus';

type ApprovalFilter =
  | 'internal_review'
  | 'pending_approval'
  | 'changes_requested'
  | 'rejected'
  | 'approved'
  | 'ready_to_publish'
  | 'draft'
  | 'all';

export const ApprovalsPage: React.FC = () => {
  const {
    posts,
    clients,
    campaigns,
    canManageCompany,
    canEditContent,
    canApproveAsClient,
    isClientPortal,
    submitPostForApproval,
    reviewPostApproval,
    duplicatePost,
    queuePostForPublishing,
    navigate,
    pushToast,
  } = useApp();

  const [filter, setFilter] = useState<ApprovalFilter>(
    isClientPortal ? 'pending_approval' : 'all'
  );
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [reviewPost, setReviewPost] = useState<Post | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [revisionModalPost, setRevisionModalPost] = useState<Post | null>(null);

  const counts = useMemo(
    () => ({
      draft: posts.filter((p) => p.status === 'draft').length,
      internal_review: posts.filter((p) => p.status === 'internal_review').length,
      pending_approval: posts.filter((p) => p.status === 'pending_approval').length,
      changes_requested: posts.filter((p) => p.status === 'changes_requested').length,
      rejected: posts.filter((p) => p.status === 'rejected').length,
      approved: posts.filter((p) => p.status === 'approved').length,
      ready_to_publish: posts.filter((p) => p.status === 'ready_to_publish').length,
    }),
    [posts]
  );

  const filteredPosts = useMemo(
    () =>
      posts.filter((p) => {
        if (companyFilter !== 'all' && p.client_id !== companyFilter) return false;
        if (filter !== 'all') return p.status === filter;
        return [
          'draft',
          'internal_review',
          'pending_approval',
          'changes_requested',
          'rejected',
          'approved',
          'ready_to_publish',
        ].includes(p.status);
      }),
    [posts, filter, companyFilter]
  );

  const handleDecision = async (postId: string, decision: ApprovalReviewDecision) => {
    if (
      (decision === 'changes_requested' || decision === 'rejected') &&
      !reviewComment.trim()
    ) {
      pushToast('Comment required', 'Add revision notes or rejection reasoning.', 'error');
      return;
    }
    await reviewPostApproval(postId, decision, reviewComment);
    setReviewComment('');
    setReviewPost(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="sf-page-title">Approval Management</h2>
          <p className="text-xs text-[#525252] mt-1">
            Draft → Internal Review → Client Approval → Approved / Revision / Rejected → Ready to Publish.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isClientPortal && (
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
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

          {canEditContent && (
            <button
              type="button"
              onClick={() => navigate('create-post')}
              className="sf-btn-primary text-xs"
            >
              New Post for Review
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['all', 'All Stages'],
            ...(!isClientPortal ? ([['internal_review', `Internal Review (${counts.internal_review})`]] as [ApprovalFilter, string][]) : []),
            ['pending_approval', `Client Approval (${counts.pending_approval})`],
            ['changes_requested', `Revisions Requested (${counts.changes_requested})`],
            ['rejected', `Rejected (${counts.rejected})`],
            ['approved', `Approved (${counts.approved})`],
            ['ready_to_publish', `Ready to Publish (${counts.ready_to_publish})`],
            ...(!isClientPortal ? ([['draft', `Drafts (${counts.draft})`]] as [ApprovalFilter, string][]) : []),
          ] as [ApprovalFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filter === id
                ? 'bg-[#171717] border-[#171717] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] border-[#E5E5E5] text-[#525252] hover:bg-[#F5F5F5]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Queue List */}
      {filteredPosts.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-5 h-5" />}
          title="No posts in this approval stage"
          description="Content submitted for internal review, sent for client approval, or marked for changes will appear here."
        />
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const comp = clients.find((c) => c.id === post.client_id);
            const campaign = campaigns.find((cmp) => cmp.id === post.campaign_id);
            const history = post.approval_history ?? [];
            const revisions = post.revisions ?? [];

            return (
              <div key={post.id} className="sf-card p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {post.media_urls[0] && (
                      <img
                        src={post.media_urls[0]}
                        alt=""
                        className="w-20 h-20 rounded-xl object-cover border border-[#E5E5E5] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <PostStatusBadge status={post.status as PostStatus} />
                        <Badge variant="neutral">{comp?.name || 'Workspace'}</Badge>
                        {campaign && <Badge variant="beige">{campaign.name}</Badge>}
                        {revisions.length > 0 && (
                          <Badge variant="neutral">v{revisions[0].version}</Badge>
                        )}
                        {post.platforms.map((pl) => (
                          <PlatformPill key={pl} platform={pl} compact />
                        ))}
                      </div>

                      <h3 className="text-sm font-semibold text-[#171717]">
                        {post.title || 'Untitled Post'}
                      </h3>
                      <p className="text-xs text-[#525252] leading-relaxed whitespace-pre-wrap">
                        {post.caption}
                      </p>
                      {post.hashtags.length > 0 && (
                        <p className="text-[11px] text-[#171717]">{post.hashtags.join(' ')}</p>
                      )}
                      {post.client_feedback && (
                        <div className="p-2.5 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs text-[#171717]">
                          <strong className="text-[11px] uppercase tracking-wider text-[#737373] block mb-0.5">
                            Latest Feedback
                          </strong>
                          {post.client_feedback}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#525252] pt-1">
                        {post.scheduled_at && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Target: {new Date(post.scheduled_at).toLocaleString()}
                            {post.timezone ? ` (${post.timezone})` : ''}
                          </span>
                        )}
                        {post.submitted_by_name && (
                          <span>Submitted by: {post.submitted_by_name}</span>
                        )}
                        {post.reviewed_by_name && (
                          <span>Reviewed by: {post.reviewed_by_name}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(post.status === 'draft' ||
                      post.status === 'changes_requested' ||
                      post.status === 'rejected') &&
                      canEditContent && (
                        <>
                          <button
                            type="button"
                            onClick={() => submitPostForApproval(post.id, undefined, 'internal_review')}
                            className="sf-btn-secondary text-xs"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Internal Review</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => submitPostForApproval(post.id, undefined, 'pending_approval')}
                            className="sf-btn-primary text-xs"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send to Client</span>
                          </button>
                        </>
                      )}

                    {post.status === 'internal_review' && canManageCompany && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewPost(post);
                          setReviewComment('');
                        }}
                        className="sf-btn-primary text-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Internal Decision</span>
                      </button>
                    )}

                    {post.status === 'pending_approval' && canApproveAsClient && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewPost(post);
                          setReviewComment('');
                        }}
                        className="sf-btn-primary text-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Client Decision</span>
                      </button>
                    )}

                    {post.status === 'approved' && canManageCompany && (
                      <button
                        type="button"
                        onClick={async () => {
                          await reviewPostApproval(post.id, 'ready_to_publish', 'Marked ready for publishing.');
                          if (post.scheduled_at) {
                            await queuePostForPublishing(post.id, post.scheduled_at, post.timezone);
                          }
                        }}
                        className="sf-btn-primary text-xs"
                      >
                        <span>
                          {post.scheduled_at ? 'Queue for Publishing' : 'Mark Ready to Publish'}
                        </span>
                      </button>
                    )}

                    {revisions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setRevisionModalPost(post)}
                        className="sf-btn-secondary text-xs"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>Revisions ({revisions.length})</span>
                      </button>
                    )}

                    {canEditContent && (
                      <>
                        <button
                          type="button"
                          onClick={() => duplicatePost(post.id)}
                          className="sf-btn-secondary text-xs"
                          title="Duplicate post as draft"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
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
                          className="sf-btn-secondary text-xs"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Approval Audit History */}
                {history.length > 0 && (
                  <div className="pt-3 border-t border-[#E5E5E5] space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#525252]">
                      Approval History
                    </p>
                    <div className="space-y-1.5">
                      {history.map((h) => (
                        <div
                          key={h.id}
                          className="flex flex-wrap items-start justify-between gap-2 text-xs bg-[#F5F5F5] px-3 py-2 rounded-lg"
                        >
                          <div className="flex items-start gap-2">
                            <MessageSquare className="w-3.5 h-3.5 text-[#525252] mt-0.5 shrink-0" />
                            <div>
                              <span className="font-medium text-[#171717]">{h.actor_name}</span>{' '}
                              {h.actor_role && (
                                <span className="text-[#525252]">
                                  ({h.actor_role.replace(/_/g, ' ')})
                                </span>
                              )}{' '}
                              <span className="font-medium text-[#333333]">
                                {h.action.replace(/_/g, ' ')}
                              </span>
                              {h.version && (
                                <span className="text-[10px] text-[#737373] ml-1.5">v{h.version}</span>
                              )}
                              {h.comment && (
                                <p className="text-[#525252] mt-0.5">{h.comment}</p>
                              )}
                            </div>
                          </div>
                          <span className="text-[11px] text-[#525252]">
                            {new Date(h.created_at).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Decision Modal */}
      <Modal
        open={Boolean(reviewPost)}
        onClose={() => setReviewPost(null)}
        title={
          reviewPost?.status === 'internal_review'
            ? 'Internal Review Decision'
            : 'Client Approval Decision'
        }
        subtitle={reviewPost?.title || 'Approve, request revisions, or reject'}
      >
        {reviewPost && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] text-xs text-[#171717] whitespace-pre-wrap">
              {reviewPost.caption}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">
                Review Comment / Revision Notes
              </label>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Add feedback, compliance verification, or requested edits..."
                className="sf-input w-full p-3 text-xs"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => handleDecision(reviewPost.id, 'rejected')}
                className="sf-btn-destructive text-xs"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>
              <button
                type="button"
                onClick={() => handleDecision(reviewPost.id, 'changes_requested')}
                className="sf-btn-secondary text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Request Revision</span>
              </button>
              {reviewPost.status === 'internal_review' && canManageCompany && (
                <button
                  type="button"
                  onClick={() => handleDecision(reviewPost.id, 'sent_to_client')}
                  className="sf-btn-secondary text-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send to Client</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDecision(reviewPost.id, 'approved')}
                className="sf-btn-primary text-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve Content</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Revision History Modal */}
      <Modal
        open={Boolean(revisionModalPost)}
        onClose={() => setRevisionModalPost(null)}
        title={`Revision Versions — ${revisionModalPost?.title || 'Post'}`}
      >
        {revisionModalPost && (
          <div className="space-y-3 max-h-[65vh] overflow-y-auto">
            {(revisionModalPost.revisions ?? []).map((rev) => (
              <div key={rev.id} className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E5E5E5] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Badge variant="beige">Version v{rev.version}</Badge>
                    <span className="font-medium text-[#171717]">{rev.author_name}</span>
                  </div>
                  <span className="text-[11px] text-[#737373]">
                    {new Date(rev.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-[#171717] whitespace-pre-wrap">{rev.caption}</p>
                {rev.hashtags.length > 0 && (
                  <p className="text-[11px] text-[#525252]">{rev.hashtags.join(' ')}</p>
                )}
                {rev.comment && (
                  <p className="text-[11px] text-[#737373] italic">Note: {rev.comment}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
