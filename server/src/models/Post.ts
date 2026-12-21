import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions, uuidDefault } from './schemaHelpers.js';

const approvalHistorySchema = new Schema(
  {
    id: { type: String, required: true },
    action: {
      type: String,
      enum: [
        'submitted',
        'internal_approved',
        'sent_to_client',
        'approved',
        'changes_requested',
        'rejected',
        'ready_to_publish',
        'commented',
      ],
      required: true,
    },
    actor_name: { type: String, required: true },
    actor_role: { type: String, default: 'team_member' },
    comment: { type: String, default: null },
    version: { type: Number, default: 1 },
    created_at: { type: String, required: true },
  },
  { _id: false }
);

const revisionSchema = new Schema(
  {
    id: { type: String, required: true },
    workspace_id: { type: String, required: true },
    post_id: { type: String, required: true },
    version: { type: Number, required: true },
    title: { type: String, default: null },
    caption: { type: String, required: true },
    hashtags: { type: [String], default: [] },
    media_urls: { type: [String], default: [] },
    content_format: { type: String, default: 'feed_post' },
    author_name: { type: String, required: true },
    author_role: { type: String, default: 'team_member' },
    comment: { type: String, default: null },
    created_at: { type: String, required: true },
  },
  { _id: false }
);

const postSchema = new Schema(
  {
    _id: { type: String, default: uuidDefault },
    workspace_id: { type: String, required: true, index: true },
    client_id: { type: String, default: null, index: true },
    campaign_id: { type: String, default: null },
    title: { type: String, default: '' },
    caption: { type: String, required: true },
    first_comment: { type: String, default: '' },
    hashtags: { type: [String], default: [] },
    platforms: { type: [String], required: true },
    content_format: {
      type: String,
      enum: ['feed_post', 'carousel', 'reel', 'story', 'short_video', 'document', 'text'],
      default: 'feed_post',
    },
    media_urls: { type: [String], default: [] },
    media_type: {
      type: String,
      enum: ['image', 'video', 'carousel', 'reel', 'logo', 'banner', 'design', 'document', 'text'],
      default: 'text',
    },
    status: {
      type: String,
      enum: [
        'draft',
        'internal_review',
        'pending_approval',
        'changes_requested',
        'rejected',
        'approved',
        'ready_to_publish',
        'scheduled',
        'publishing',
        'published',
        'failed',
        'cancelled',
      ],
      default: 'draft',
      index: true,
    },
    scheduled_at: { type: String, default: null, index: true },
    timezone: { type: String, default: 'UTC' },
    published_at: { type: String, default: null },
    published_url: { type: String, default: null },
    external_post_id: { type: String, default: null },
    idempotency_key: { type: String, default: null },
    author_id: { type: String, default: null },
    assigned_to: { type: String, default: null },
    internal_notes: { type: String, default: '' },
    client_feedback: { type: String, default: '' },
    requires_client_approval: { type: Boolean, default: true },
    submitted_by_name: { type: String, default: null },
    submitted_at: { type: String, default: null },
    reviewed_by_name: { type: String, default: null },
    reviewed_at: { type: String, default: null },
    approval_history: { type: [approvalHistorySchema], default: [] },
    revisions: { type: [revisionSchema], default: [] },
    is_demo: { type: Boolean, default: false },
    metrics: {
      type: new Schema(
        {
          reach: { type: Number, default: 0 },
          impressions: { type: Number, default: 0 },
          likes: { type: Number, default: 0 },
          comments: { type: Number, default: 0 },
          shares: { type: Number, default: 0 },
          saves: { type: Number, default: 0 },
          video_views: { type: Number, default: 0 },
          profile_visits: { type: Number, default: 0 },
          link_clicks: { type: Number, default: 0 },
        },
        { _id: false }
      ),
      default: undefined,
    },
  },
  baseSchemaOptions
);

postSchema.index({ workspace_id: 1, client_id: 1, scheduled_at: 1 });
export const PostModel = mongoose.model('Post', postSchema);

const postTemplateSchema = new Schema(
  {
    _id: { type: String, default: uuidDefault },
    workspace_id: { type: String, required: true, index: true },
    client_id: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true },
    platforms: { type: [String], default: [] },
    content_format: { type: String, default: 'feed_post' },
    caption: { type: String, required: true },
    hashtags: { type: [String], default: [] },
    first_comment: { type: String, default: '' },
    media_urls: { type: [String], default: [] },
  },
  baseSchemaOptions
);

export const PostTemplateModel = mongoose.model('PostTemplate', postTemplateSchema);
