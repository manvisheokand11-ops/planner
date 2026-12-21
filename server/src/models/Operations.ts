import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions, uuidDefault } from './schemaHelpers.js';

const taskCommentSchema = new Schema(
  {
    id: { type: String, required: true },
    task_id: { type: String, required: true },
    author_id: { type: String, default: null },
    author_name: { type: String, required: true },
    body: { type: String, required: true },
    created_at: { type: String, required: true },
  },
  { _id: false }
);

const taskAttachmentSchema = new Schema(
  {
    id: { type: String, required: true },
    task_id: { type: String, required: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
    mime_type: { type: String, default: '' },
    file_size: { type: Number, default: 0 },
    created_at: { type: String, required: true },
  },
  { _id: false }
);

const taskActivitySchema = new Schema(
  {
    id: { type: String, required: true },
    task_id: { type: String, required: true },
    actor_name: { type: String, required: true },
    action: { type: String, required: true },
    created_at: { type: String, required: true },
  },
  { _id: false }
);

export const TaskModel = mongoose.model(
  'Task',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      title: { type: String, required: true, trim: true },
      description: { type: String, default: '' },
      assigned_to: { type: String, default: null, index: true },
      assigned_by: { type: String, default: null },
      start_date: { type: String, default: null },
      due_date: { type: String, default: null, index: true },
      priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
      status: { type: String, enum: ['todo', 'in_progress', 'review', 'done'], default: 'todo' },
      comments: { type: [taskCommentSchema], default: [] },
      attachments: { type: [taskAttachmentSchema], default: [] },
      activity: { type: [taskActivitySchema], default: [] },
    },
    baseSchemaOptions
  )
);

export const CampaignModel = mongoose.model(
  'Campaign',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      name: { type: String, required: true, trim: true },
      objective: { type: String, default: '' },
      description: { type: String, default: '' },
      platforms: { type: [String], default: [] },
      assigned_member_ids: { type: [String], default: [] },
      budget: { type: Number, default: 0 },
      currency: { type: String, default: 'AUD' },
      start_date: { type: String, required: true },
      end_date: { type: String, required: true },
      target_audience: { type: String, default: '' },
      status: { type: String, enum: ['planned', 'active', 'paused', 'completed'], default: 'planned' },
      is_demo: { type: Boolean, default: false },
      metrics: {
        type: new Schema(
          {
            reach: { type: Number, default: 0 },
            impressions: { type: Number, default: 0 },
            clicks: { type: Number, default: 0 },
            conversions: { type: Number, default: 0 },
            engagement_rate: { type: Number, default: 0 },
          },
          { _id: false }
        ),
        default: undefined,
      },
    },
    baseSchemaOptions
  )
);

export const MediaFolderModel = mongoose.model(
  'MediaFolder',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      name: { type: String, required: true, trim: true },
    },
    baseSchemaOptions
  )
);

export const MediaAssetModel = mongoose.model(
  'MediaAsset',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      folder_id: { type: String, default: null },
      name: { type: String, required: true, trim: true },
      file_url: { type: String, required: true },
      storage_path: { type: String, default: null }, // Cloudinary public_id
      media_type: {
        type: String,
        enum: ['image', 'video', 'reel', 'logo', 'banner', 'design', 'document'],
        default: 'image',
      },
      mime_type: { type: String, default: 'application/octet-stream' },
      file_size: { type: Number, default: 0 },
      width: { type: Number, default: null },
      height: { type: Number, default: null },
      tags: { type: [String], default: [] },
    },
    baseSchemaOptions
  )
);

export const SavedCaptionModel = mongoose.model(
  'SavedCaption',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      title: { type: String, required: true, trim: true },
      content: { type: String, required: true },
      platform: { type: String, default: null },
      category: { type: String, default: 'Editorial' },
    },
    baseSchemaOptions
  )
);

export const HashtagCollectionModel = mongoose.model(
  'HashtagCollection',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      name: { type: String, required: true, trim: true },
      hashtags: { type: [String], default: [] },
    },
    baseSchemaOptions
  )
);

export const SocialAccountModel = mongoose.model(
  'SocialAccount',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      platform: { type: String, required: true },
      account_name: { type: String, required: true, trim: true },
      handle: { type: String, required: true, trim: true },
      avatar_url: { type: String, default: null },
      platform_account_id: { type: String, default: null },
      followers_count: { type: Number, default: 0 },
      connection_status: {
        type: String,
        enum: ['connected', 'disconnected', 'expired', 'demo'],
        default: 'disconnected',
      },
      oauth_configured: { type: Boolean, default: false },
      oauth_provider: { type: String, default: null },
      token_expires_at: { type: String, default: null },
      scopes: { type: [String], default: [] },
      last_error: { type: String, default: null },
      messaging_supported: { type: Boolean, default: false },
      last_synced_at: { type: String, default: null },
    },
    baseSchemaOptions
  )
);

export const PublishingJobModel = mongoose.model(
  'PublishingJob',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      post_id: { type: String, required: true, index: true },
      social_account_id: { type: String, default: null },
      platforms: { type: [String], default: [] },
      scheduled_for: { type: String, required: true, index: true },
      timezone: { type: String, default: 'UTC' },
      status: {
        type: String,
        enum: ['queued', 'publishing', 'published', 'failed', 'cancelled'],
        default: 'queued',
      },
      idempotency_key: { type: String, required: true, unique: true },
      attempts: { type: Number, default: 0 },
      published_url: { type: String, default: null },
      external_post_id: { type: String, default: null },
      error_message: { type: String, default: null },
    },
    baseSchemaOptions
  )
);

export const ApiLogModel = mongoose.model(
  'ApiLog',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      platform: { type: String, required: true },
      action: { type: String, enum: ['oauth', 'sync', 'publish', 'analytics'], required: true },
      status: { type: String, enum: ['success', 'error', 'warning'], required: true },
      message: { type: String, required: true },
    },
    baseSchemaOptions
  )
);

export const AnalyticsPointModel = mongoose.model(
  'AnalyticsPoint',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      date: { type: String, required: true, index: true },
      label: { type: String, required: true },
      followers: { type: Number, default: 0 },
      reach: { type: Number, default: 0 },
      impressions: { type: Number, default: 0 },
      engagement_rate: { type: Number, default: 0 },
      likes: { type: Number, default: 0 },
      comments: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
      saves: { type: Number, default: 0 },
      video_views: { type: Number, default: 0 },
      profile_visits: { type: Number, default: 0 },
      link_clicks: { type: Number, default: 0 },
      platform: { type: String, default: 'all' },
      source: { type: String, enum: ['connected', 'manual', 'demo'], default: 'manual' },
      is_demo: { type: Boolean, default: false },
    },
    baseSchemaOptions
  )
);

export const MonthlyReportModel = mongoose.model(
  'MonthlyReport',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      company_id: { type: String, default: null, index: true },
      title: { type: String, required: true },
      period_start: { type: String, required: true },
      period_end: { type: String, required: true },
      summary_json: { type: Schema.Types.Mixed, required: true },
      visible_to_client: { type: Boolean, default: true },
      generated_by_name: { type: String, required: true },
    },
    baseSchemaOptions
  )
);

export const NotificationModel = mongoose.model(
  'Notification',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      task_id: { type: String, default: null },
      post_id: { type: String, default: null },
      invoice_id: { type: String, default: null },
      route: { type: String, default: null },
      title: { type: String, required: true },
      description: { type: String, required: true },
      type: { type: String, enum: ['info', 'success', 'warning', 'error'], default: 'info' },
      read: { type: Boolean, default: false, index: true },
    },
    baseSchemaOptions
  )
);

export const ActivityLogModel = mongoose.model(
  'ActivityLog',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      client_id: { type: String, default: null, index: true },
      actor_name: { type: String, required: true },
      action: { type: String, required: true },
      entity_type: { type: String, required: true },
      entity_label: { type: String, required: true },
    },
    baseSchemaOptions
  )
);

const paymentTxSchema = new Schema(
  {
    id: { type: String, required: true },
    workspace_id: { type: String, required: true },
    invoice_id: { type: String, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'AUD' },
    method: { type: String, default: 'Bank Transfer' },
    reference: { type: String, default: '' },
    notes: { type: String, default: '' },
    paid_at: { type: String, required: true },
  },
  { _id: false }
);

export const InvoiceModel = mongoose.model(
  'Invoice',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      company_id: { type: String, required: true, index: true },
      invoice_number: { type: String, required: true },
      amount: { type: Number, required: true },
      currency: { type: String, default: 'AUD' },
      issue_date: { type: String, required: true },
      due_date: { type: String, required: true },
      status: { type: String, enum: ['paid', 'pending', 'overdue', 'cancelled'], default: 'pending' },
      notes: { type: String, default: '' },
      paid_at: { type: String, default: null },
      last_reminder_sent_at: { type: String, default: null },
      payments: { type: [paymentTxSchema], default: [] },
    },
    baseSchemaOptions
  )
);

export const SupportRequestModel = mongoose.model(
  'SupportRequest',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      company_id: { type: String, default: null, index: true },
      submitted_by_id: { type: String, default: null },
      submitted_by_name: { type: String, required: true },
      subject: { type: String, required: true },
      description: { type: String, required: true },
      priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
      status: { type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open' },
      admin_response: { type: String, default: null },
    },
    baseSchemaOptions
  )
);

export const AnnouncementModel = mongoose.model(
  'Announcement',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      company_id: { type: String, default: null, index: true },
      title: { type: String, required: true },
      message: { type: String, required: true },
      priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
      created_by_name: { type: String, required: true },
    },
    baseSchemaOptions
  )
);

export const SavedContentIdeaModel = mongoose.model(
  'SavedContentIdea',
  new Schema(
    {
      _id: { type: String, default: uuidDefault },
      workspace_id: { type: String, required: true, index: true },
      company_id: { type: String, required: true, index: true },
      title: { type: String, required: true },
      content: { type: String, required: true },
      category: { type: String, default: 'Post Idea' },
      platform: { type: String, default: null },
    },
    baseSchemaOptions
  )
);
