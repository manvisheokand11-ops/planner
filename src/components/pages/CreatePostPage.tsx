import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  Copy,
  Hash,
  Heart,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Send,
  Share2,
  ThumbsUp,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PLATFORM_LIST, PLATFORMS } from '../../lib/platforms';
import type { ContentFormat, MediaAssetKind, SocialPlatform } from '../../types';
import { Badge, Modal, SubNavBar } from '../ui/Primitives';
import { PostStatusBadge } from '../ui/PostStatus';

const CONTENT_FORMAT_LABELS: { id: ContentFormat; label: string }[] = [
  { id: 'feed_post', label: 'Feed Post' },
  { id: 'carousel', label: 'Carousel' },
  { id: 'reel', label: 'Reel' },
  { id: 'story', label: 'Story' },
  { id: 'short_video', label: 'Short Video' },
  { id: 'document', label: 'Document / Article' },
  { id: 'text', label: 'Text Update' },
];

const COMMON_TIMEZONES = [
  'Australia/Melbourne',
  'Australia/Sydney',
  'UTC',
  'Asia/Kolkata',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
];

export const CreatePostPage: React.FC = () => {
  const {
    posts,
    clients,
    campaigns,
    teamMembers,
    mediaAssets,
    hashtagCollections,
    savedCaptions,
    postTemplates,
    user,
    canEditContent,
    postDraftPrefill,
    clearPostDraftPrefill,
    savePost,
    duplicatePost,
    queuePostForPublishing,
    publishPostNow,
    savePostTemplate,
    uploadMediaFile,
    navigate,
    pushToast,
    activeClientId,
  } = useApp();

  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [hashtagText, setHashtagText] = useState('');
  const [firstComment, setFirstComment] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>(['instagram', 'linkedin']);
  const [contentFormat, setContentFormat] = useState<ContentFormat>('feed_post');
  const [clientId, setClientId] = useState<string>(activeClientId !== 'all' ? activeClientId : clients[0]?.id || '');
  const [campaignId, setCampaignId] = useState<string>('');
  const [assignedTo, setAssignedTo] = useState<string>('');
  const [requiresClientApproval, setRequiresClientApproval] = useState<boolean>(true);
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [mediaType, setMediaType] = useState<MediaAssetKind | 'carousel' | 'text'>('text');

  const toLocalDateInput = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const defaultDate = new Date(Date.now() + 86400000);
  const [scheduleDate, setScheduleDate] = useState(toLocalDateInput(defaultDate));
  const [scheduleTime, setScheduleTime] = useState('10:00');
  const [timezone, setTimezone] = useState(user.timezone || browserTz);

  const [previewTab, setPreviewTab] = useState<SocialPlatform>('instagram');
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [libraryModalOpen, setLibraryModalOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!postDraftPrefill) return;
    if (postDraftPrefill.id) setEditingId(postDraftPrefill.id);
    if (postDraftPrefill.title !== undefined) setTitle(postDraftPrefill.title);
    if (postDraftPrefill.caption !== undefined) setCaption(postDraftPrefill.caption);
    if (postDraftPrefill.hashtags) setHashtagText(postDraftPrefill.hashtags.join(' '));
    if (postDraftPrefill.platforms?.length) {
      setSelectedPlatforms(postDraftPrefill.platforms);
      setPreviewTab(postDraftPrefill.platforms[0]);
    }
    if (postDraftPrefill.content_format) setContentFormat(postDraftPrefill.content_format);
    if (postDraftPrefill.client_id) setClientId(postDraftPrefill.client_id);
    if (postDraftPrefill.campaign_id) setCampaignId(postDraftPrefill.campaign_id);
    if (postDraftPrefill.assigned_to !== undefined) setAssignedTo(postDraftPrefill.assigned_to || '');
    if (postDraftPrefill.internal_notes !== undefined) setInternalNotes(postDraftPrefill.internal_notes || '');
    if (postDraftPrefill.requires_client_approval !== undefined) {
      setRequiresClientApproval(postDraftPrefill.requires_client_approval);
    }
    if (postDraftPrefill.first_comment !== undefined) setFirstComment(postDraftPrefill.first_comment);
    if (postDraftPrefill.timezone) setTimezone(postDraftPrefill.timezone);
    if (postDraftPrefill.media_urls?.length) {
      setMediaUrls(postDraftPrefill.media_urls);
      setMediaType(postDraftPrefill.media_type ?? (postDraftPrefill.media_urls.length > 1 ? 'carousel' : 'image'));
    }
    if (postDraftPrefill.scheduled_at) {
      const d = new Date(postDraftPrefill.scheduled_at);
      setScheduleDate(toLocalDateInput(d));
      setScheduleTime(d.toTimeString().slice(0, 5));
    }
    clearPostDraftPrefill();
  }, [postDraftPrefill, clearPostDraftPrefill]);

  const parsedHashtags = useMemo(
    () =>
      hashtagText
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`)),
    [hashtagText]
  );

  const togglePlatform = (pl: SocialPlatform) => {
    setSelectedPlatforms((prev) => {
      const next = prev.includes(pl) ? prev.filter((p) => p !== pl) : [...prev, pl];
      if (next.length && !next.includes(previewTab)) setPreviewTab(next[0]);
      return next;
    });
  };

  const fullTextLength = caption.length + (parsedHashtags.length ? parsedHashtags.join(' ').length + 1 : 0);

  const platformWarnings = useMemo(() => {
    const warnings: string[] = [];
    selectedPlatforms.forEach((pl) => {
      const meta = PLATFORMS[pl];
      if (fullTextLength > meta.charLimit) {
        warnings.push(`${meta.label} character limit exceeded (${fullTextLength}/${meta.charLimit}).`);
      }
      if (parsedHashtags.length > meta.hashtagLimit) {
        warnings.push(`${meta.label} recommends max ${meta.hashtagLimit} hashtags.`);
      }
    });
    return warnings;
  }, [selectedPlatforms, fullTextLength, parsedHashtags]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const uploadedUrls: string[] = [];
    let lastKind: MediaAssetKind = 'image';
    for (const file of files) {
      const asset = await uploadMediaFile(file, null, clientId || null);
      uploadedUrls.push(asset.file_url);
      lastKind = asset.media_type;
    }
    const merged = [...mediaUrls, ...uploadedUrls];
    setMediaUrls(merged);
    setMediaType(merged.length > 1 ? 'carousel' : lastKind);
    if (merged.length > 1 && contentFormat === 'feed_post') {
      setContentFormat('carousel');
    }
    e.target.value = '';
  };

  const removeMediaAt = (idx: number) => {
    const next = mediaUrls.filter((_, i) => i !== idx);
    setMediaUrls(next);
    setPreviewSlideIdx(0);
    if (next.length === 0) setMediaType('text');
  };

  const moveMedia = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= mediaUrls.length) return;
    const copy = [...mediaUrls];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setMediaUrls(copy);
  };

  const validateForSubmit = (requireSchedule: boolean): boolean => {
    const errs: string[] = [];
    if (!caption.trim()) errs.push('Caption text cannot be empty.');
    if (selectedPlatforms.length === 0) errs.push('Select at least one target social platform.');
    if (requireSchedule && (!scheduleDate || !scheduleTime)) {
      errs.push('Choose both schedule date and time.');
    }
    if (platformWarnings.length > 0) {
      errs.push(...platformWarnings);
    }
    setValidationErrors(errs);
    return errs.length === 0;
  };

  const handleSave = async (
    action: 'draft' | 'internal_review' | 'client_approval' | 'schedule' | 'publish'
  ) => {
    if (!canEditContent) {
      pushToast('Read-only access', 'Your role cannot create or edit posts.', 'error');
      return;
    }
    if (!validateForSubmit(action === 'schedule')) return;

    setSaving(true);
    try {
      const scheduledIso = new Date(`${scheduleDate}T${scheduleTime}:00`).toISOString();
      const targetStatus =
        action === 'draft'
          ? 'draft'
          : action === 'internal_review'
            ? 'internal_review'
            : action === 'client_approval'
              ? 'pending_approval'
              : action === 'schedule'
                ? 'scheduled'
                : 'approved';

      const saved = await savePost({
        id: editingId,
        client_id: clientId || null,
        campaign_id: campaignId || null,
        title: title.trim() || caption.trim().slice(0, 48),
        caption: caption.trim(),
        hashtags: parsedHashtags,
        first_comment: firstComment.trim(),
        internal_notes: internalNotes.trim(),
        platforms: selectedPlatforms,
        content_format: contentFormat,
        assigned_to: assignedTo || null,
        requires_client_approval: requiresClientApproval,
        media_urls: mediaUrls,
        media_type: mediaUrls.length ? (mediaUrls.length > 1 ? 'carousel' : mediaType) : 'text',
        status: targetStatus,
        scheduled_at: action === 'draft' ? null : scheduledIso,
        timezone,
      });

      if (action === 'schedule' && (!requiresClientApproval || saved.status === 'approved' || saved.status === 'scheduled')) {
        await queuePostForPublishing(saved.id, scheduledIso, timezone);
      }

      if (action === 'publish') {
        await publishPostNow(saved.id);
      }

      navigate(
        action === 'internal_review' || action === 'client_approval'
          ? 'approvals'
          : action === 'schedule'
            ? 'scheduled-posts'
            : 'planner'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim() || !caption.trim()) {
      pushToast('Missing fields', 'Provide template name and caption text.', 'error');
      return;
    }
    await savePostTemplate({
      client_id: clientId || null,
      name: templateName.trim(),
      platforms: selectedPlatforms,
      content_format: contentFormat,
      caption: caption.trim(),
      hashtags: parsedHashtags,
      first_comment: firstComment.trim(),
      media_urls: mediaUrls,
    });
    setTemplateName('');
    setTemplateModalOpen(false);
  };

  const activeClient = clients.find((c) => c.id === clientId);
  const editingPost = editingId ? posts.find((p) => p.id === editingId) : undefined;
  const previewBrandName = activeClient?.name || 'PLANNER Studio';
  const previewHandle = `@${previewBrandName.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  const currentMedia = mediaUrls[previewSlideIdx] || mediaUrls[0];

  const timezoneChoices = Array.from(new Set([timezone, browserTz, ...COMMON_TIMEZONES]));

  return (
    <div className="space-y-5">
      <SubNavBar
        items={[
          { label: 'Content Planner', active: false, onClick: () => navigate('planner') },
          { label: 'Create Post', active: true, onClick: () => navigate('create-post') },
          { label: 'Scheduled Posts', active: false, onClick: () => navigate('scheduled-posts') },
          { label: 'Social Accounts', active: false, onClick: () => navigate('social-accounts') },
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Editor Column */}
        <div className="xl:col-span-7 space-y-5">
          <div className="sf-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="sf-page-title">
                    {editingId ? 'Edit Post' : 'Post Creation Studio'}
                  </h2>
                  {editingPost && <PostStatusBadge status={editingPost.status} />}
                </div>
                <p className="text-xs text-[#525252] mt-1">
                  Compose multi-channel content, attach creatives, and route through approvals.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {postTemplates.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const tpl = postTemplates.find((t) => t.id === e.target.value);
                      if (!tpl) return;
                      setTitle(tpl.name);
                      setCaption(tpl.caption);
                      setHashtagText(tpl.hashtags.join(' '));
                      setFirstComment(tpl.first_comment || '');
                      setSelectedPlatforms(tpl.platforms);
                      setContentFormat(tpl.content_format);
                      if (tpl.media_urls.length) {
                        setMediaUrls(tpl.media_urls);
                        setMediaType(tpl.media_urls.length > 1 ? 'carousel' : 'image');
                      }
                      pushToast('Template loaded', tpl.name, 'info');
                    }}
                    className="sf-input w-auto px-2.5 py-1.5 text-xs"
                  >
                    <option value="" disabled>
                      Load template...
                    </option>
                    {postTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(true)}
                  className="sf-btn-secondary px-3 py-1.5 text-xs"
                >
                  Save Template
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={async () => {
                      const dup = await duplicatePost(editingId);
                      if (dup) {
                        setEditingId(dup.id);
                        setTitle(dup.title || '');
                      }
                    }}
                    className="sf-btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                )}
              </div>
            </div>

            {editingPost?.client_feedback && (
              <div className="p-3.5 rounded-lg bg-[#F4F2ED] border border-[#DDD8CE] text-xs text-[#44403C]">
                <p className="font-semibold text-[11px] uppercase tracking-wider mb-0.5">Client Feedback</p>
                <p>{editingPost.client_feedback}</p>
              </div>
            )}

            {validationErrors.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#F5ECEC] border border-[#E5D0D0] space-y-1">
                {validationErrors.map((err) => (
                  <p key={err} className="text-xs text-[#991B1B] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{err}</span>
                  </p>
                ))}
              </div>
            )}

            {/* Company, Campaign, Format, Assignee */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Company Workspace</label>
                <select
                  value={clientId}
                  onChange={(e) => {
                    setClientId(e.target.value);
                    setCampaignId('');
                  }}
                  className="sf-input"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Campaign (Optional)</label>
                <select
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="sf-input"
                >
                  <option value="">No Campaign Linked</option>
                  {campaigns
                    .filter((cmp) => !clientId || cmp.client_id === clientId)
                    .map((cmp) => (
                      <option key={cmp.id} value={cmp.id}>
                        {cmp.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Post Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short reference title for calendar & approvals"
                  className="sf-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[#171717] mb-1">Content Format</label>
                  <select
                    value={contentFormat}
                    onChange={(e) => setContentFormat(e.target.value as ContentFormat)}
                    className="sf-input"
                  >
                    {CONTENT_FORMAT_LABELS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#171717] mb-1">Assigned Member</label>
                  <select
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="sf-input"
                  >
                    <option value="">Unassigned</option>
                    {teamMembers
                      .filter((m) => m.role !== 'client')
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.full_name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Platform Selector */}
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-2">Target Platforms</label>
              <div className="flex flex-wrap gap-2">
                {PLATFORM_LIST.map((pl) => {
                  const selected = selectedPlatforms.includes(pl.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => togglePlatform(pl.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-[#171717] border-[#171717] text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] border-[#E5E5E5] text-[#525252] hover:bg-[#F5F5F5]'
                      }`}
                    >
                      {pl.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Caption Editor */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#171717]">Caption & Copy</label>
                {savedCaptions.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const found = savedCaptions.find((c) => c.id === e.target.value);
                      if (found) setCaption((prev) => (prev ? `${prev}\n\n${found.content}` : found.content));
                    }}
                    className="text-[11px] text-[#171717] bg-transparent border border-[#E5E5E5] rounded-lg px-2 py-1"
                  >
                    <option value="" disabled>
                      Insert saved caption...
                    </option>
                    {savedCaptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <textarea
                rows={5}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write your caption here..."
                className="sf-input leading-relaxed"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {selectedPlatforms.map((pl) => {
                  const limit = PLATFORMS[pl].charLimit;
                  const over = fullTextLength > limit;
                  return (
                    <span
                      key={pl}
                      className={`text-[11px] px-2 py-0.5 rounded-md border ${
                        over
                          ? 'bg-[#F5ECEC] border-[#E5D0D0] text-[#991B1B]'
                          : 'bg-[#F5F5F5] border-[#E5E5E5] text-[#525252]'
                      }`}
                    >
                      {PLATFORMS[pl].shortLabel}: {fullTextLength}/{limit}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Manual Hashtags */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#171717] flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-[#525252]" />
                  <span>Hashtags (manual entry · {parsedHashtags.length})</span>
                </label>
                {hashtagCollections.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const col = hashtagCollections.find((h) => h.id === e.target.value);
                      if (col) setHashtagText((prev) => `${prev} ${col.hashtags.join(' ')}`.trim());
                    }}
                    className="text-[11px] text-[#171717] bg-transparent border border-[#E5E5E5] rounded-lg px-2 py-1"
                  >
                    <option value="" disabled>
                      Insert hashtag set...
                    </option>
                    {hashtagCollections.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <input
                type="text"
                value={hashtagText}
                onChange={(e) => setHashtagText(e.target.value)}
                placeholder="#brand #campaign #updates"
                className="sf-input"
              />
            </div>

            {/* Multiple Media Attachments */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#171717] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#525252]" />
                  <span>Media Attachments ({mediaUrls.length})</span>
                </label>
                {mediaUrls.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMediaUrls([]);
                      setMediaType('text');
                    }}
                    className="text-xs text-[#991B1B] hover:underline"
                  >
                    Clear all media
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="sf-btn-secondary text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Images / Video (Multi-select)</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*,.pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setLibraryModalOpen(true)}
                  className="sf-btn-secondary text-xs"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Add from Content Library</span>
                </button>
              </div>

              {mediaUrls.length > 0 && (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {mediaUrls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative w-24 rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] overflow-hidden"
                    >
                      {mediaType === 'video' || mediaType === 'reel' ? (
                        <video src={url} className="w-full h-16 object-cover" />
                      ) : (
                        <img src={url} alt="" className="w-full h-16 object-cover" />
                      )}
                      <div className="flex items-center justify-between px-1 py-0.5 bg-[#FFFFFF] border-t border-[#E5E5E5] text-[10px]">
                        <button
                          type="button"
                          onClick={() => moveMedia(idx, -1)}
                          disabled={idx === 0}
                          className="text-[#525252] disabled:opacity-30"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMedia(idx, 1)}
                          disabled={idx === mediaUrls.length - 1}
                          className="text-[#525252] disabled:opacity-30"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          onClick={() => removeMediaAt(idx)}
                          className="text-[#991B1B]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* First Comment & Internal Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">First Comment</label>
                <input
                  type="text"
                  value={firstComment}
                  onChange={(e) => setFirstComment(e.target.value)}
                  placeholder="Optional pinned comment or CTA..."
                  className="sf-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Internal Team Notes</label>
                <input
                  type="text"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Creative brief or compliance instructions..."
                  className="sf-input"
                />
              </div>
            </div>

            {/* Schedule Date, Time, Timezone & Approval Gate */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2 border-t border-[#E5E5E5]">
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Schedule Date</label>
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="sf-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Schedule Time</label>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="sf-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Timezone</label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="sf-input"
                >
                  {timezoneChoices.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#171717] cursor-pointer">
              <input
                type="checkbox"
                checked={requiresClientApproval}
                onChange={(e) => setRequiresClientApproval(e.target.checked)}
              />
              <span>Require client approval before post can be scheduled or published</span>
            </label>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E5E5E5]">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('draft')}
                className="sf-btn-secondary text-xs"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('internal_review')}
                className="sf-btn-secondary text-xs"
              >
                Submit Internal Review
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('client_approval')}
                className="sf-btn-secondary text-xs"
              >
                Send for Client Approval
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('publish')}
                className="sf-btn-secondary text-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish Now</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('schedule')}
                className="sf-btn-primary text-xs"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Queue Schedule</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Live Preview Column */}
        <div className="xl:col-span-5 space-y-4">
          <div className="sf-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-semibold text-[#171717]">Live Channel Preview</h3>
              <div className="flex flex-wrap rounded-lg bg-[#FAFAFA] p-1 border border-[#E5E5E5] gap-0.5">
                {PLATFORM_LIST.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setPreviewTab(pl.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                      previewTab === pl.id ? 'bg-[#171717] text-[#FFFFFF]' : 'text-[#525252]'
                    }`}
                  >
                    {pl.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E5E5] bg-[#FFFFFF] overflow-hidden">
              <div className="p-3.5 flex items-center justify-between border-b border-[#E5E5E5]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#EEEEEE] text-[#171717] flex items-center justify-center text-xs font-semibold">
                    {previewBrandName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#171717]">{previewBrandName}</p>
                    <p className="text-[10px] text-[#525252]">
                      {previewTab === 'linkedin'
                        ? `${activeClient?.industry || 'Agency'} • Sponsored`
                        : `${previewHandle} • ${contentFormat.replace('_', ' ')}`}
                    </p>
                  </div>
                </div>
                <Badge variant="neutral">{PLATFORMS[previewTab].label}</Badge>
              </div>

              {previewTab !== 'instagram' && (
                <div className="p-3.5 text-xs text-[#171717] whitespace-pre-wrap leading-relaxed">
                  {caption || 'Your post caption preview will appear here as you compose...'}
                  {parsedHashtags.length > 0 && (
                    <p className="mt-2 text-[#525252]">{parsedHashtags.join(' ')}</p>
                  )}
                </div>
              )}

              {currentMedia ? (
                <div className="relative">
                  {mediaType === 'video' || mediaType === 'reel' || contentFormat === 'reel' || contentFormat === 'short_video' ? (
                    <video src={currentMedia} controls className="w-full max-h-72 bg-black" />
                  ) : (
                    <img src={currentMedia} alt="" className="w-full max-h-72 object-cover" />
                  )}
                  {mediaUrls.length > 1 && (
                    <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-[#171717]/80 text-[#FFFFFF] px-2 py-1 rounded-md text-[10px]">
                      <button
                        type="button"
                        onClick={() => setPreviewSlideIdx((i) => Math.max(0, i - 1))}
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <span>
                        {previewSlideIdx + 1}/{mediaUrls.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewSlideIdx((i) => Math.min(mediaUrls.length - 1, i + 1))}
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-48 bg-[#FAFAFA] flex flex-col items-center justify-center text-[#737373] border-y border-[#E5E5E5]">
                  <ImageIcon className="w-6 h-6 mb-1" />
                  <span className="text-xs">No visual attached yet</span>
                </div>
              )}

              <div className="px-3.5 py-2.5 border-t border-[#E5E5E5] flex items-center justify-between text-[#525252]">
                {previewTab === 'instagram' || previewTab === 'tiktok' ? (
                  <>
                    <div className="flex items-center gap-3.5">
                      <Heart className="w-4 h-4" />
                      <MessageCircle className="w-4 h-4" />
                      <Share2 className="w-4 h-4" />
                    </div>
                    <Bookmark className="w-4 h-4" />
                  </>
                ) : (
                  <div className="flex items-center justify-around w-full text-[11px] font-medium">
                    <span className="flex items-center gap-1"><ThumbsUp className="w-3.5 h-3.5" /> Like</span>
                    <span className="flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> Comment</span>
                    <span className="flex items-center gap-1"><Share2 className="w-3.5 h-3.5" /> Share</span>
                  </div>
                )}
              </div>

              {previewTab === 'instagram' && (
                <div className="px-3.5 pb-3.5 text-xs text-[#171717] space-y-1.5">
                  <p className="whitespace-pre-wrap leading-relaxed">
                    <span className="font-semibold mr-1.5">{previewHandle}</span>
                    {caption || 'Your Instagram caption preview appears here...'}
                  </p>
                  {parsedHashtags.length > 0 && (
                    <p className="text-[#525252]">{parsedHashtags.join(' ')}</p>
                  )}
                </div>
              )}

              {firstComment && (
                <div className="px-3.5 py-2.5 bg-[#FAFAFA] border-t border-[#E5E5E5] text-[11px] text-[#525252]">
                  <span className="font-semibold text-[#171717]">First Comment: </span>
                  {firstComment}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Media Picker Modal (supports multi-select additions) */}
      <Modal
        open={libraryModalOpen}
        onClose={() => setLibraryModalOpen(false)}
        title="Add from Content Library"
        maxWidth="max-w-2xl"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {mediaAssets.map((asset) => {
            const added = mediaUrls.includes(asset.file_url);
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => {
                  if (added) return;
                  const next = [...mediaUrls, asset.file_url];
                  setMediaUrls(next);
                  setMediaType(next.length > 1 ? 'carousel' : asset.media_type);
                  setLibraryModalOpen(false);
                }}
                className={`rounded-xl border overflow-hidden text-left bg-[#FFFFFF] ${
                  added ? 'border-[#171717] opacity-60' : 'border-[#E5E5E5] hover:border-[#171717]'
                }`}
              >
                {asset.media_type === 'video' || asset.media_type === 'reel' ? (
                  <video src={asset.file_url} className="w-full h-28 object-cover" />
                ) : (
                  <img src={asset.file_url} alt={asset.name} className="w-full h-28 object-cover" />
                )}
                <p className="p-2 text-[11px] text-[#171717] truncate">
                  {asset.name} {added ? '(Attached)' : ''}
                </p>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Save Reusable Template Modal */}
      <Modal open={templateModalOpen} onClose={() => setTemplateModalOpen(false)} title="Save Reusable Post Template">
        <form onSubmit={handleSaveAsTemplate} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Template Name *</label>
            <input
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="e.g., Weekly Case Study Carousel"
              className="sf-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTemplateModalOpen(false)} className="sf-btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" className="sf-btn-primary text-xs">
              Save Template
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
