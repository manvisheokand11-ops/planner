import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions, uuidDefault } from './schemaHelpers.js';

const checklistItemSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    completed: { type: Boolean, default: false },
    completed_at: { type: String, default: null },
    completed_by: { type: String, default: null },
  },
  { _id: false }
);

const brandProfileSchema = new Schema(
  {
    company_id: String,
    industry: String,
    location: String,
    description: String,
    services: { type: [String], default: [] },
    content_focus: { type: [String], default: [] },
    target_audience: String,
    preferred_tone: String,
    brand_colors: { type: [String], default: [] },
    brand_fonts: { type: [String], default: [] },
    brand_guidelines: String,
    ai_system_instructions: String,
    compliance_rules: { type: [String], default: [] },
    updated_at: String,
  },
  { _id: false }
);

const companySchema = new Schema(
  {
    _id: { type: String, default: uuidDefault },
    workspace_id: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    logo_url: { type: String, default: null },
    industry: { type: String, required: true, trim: true },
    location: { type: String, default: '' },
    description: { type: String, default: '' },
    services: { type: [String], default: [] },
    content_focus: { type: [String], default: [] },
    target_audience: { type: String, default: '' },
    brand_colors: { type: [String], default: ['#171717', '#F5F5F5', '#737373'] },
    brand_fonts: { type: [String], default: ['Inter'] },
    brand_guidelines: { type: String, default: '' },
    client_notes: { type: String, default: '' },
    onboarding_checklist: { type: [checklistItemSchema], default: [] },
    is_billable_client: { type: Boolean, default: true },
    contact_name: { type: String, default: '' },
    contact_email: { type: String, default: '' },
    contact_phone: { type: String, default: '' },
    website: { type: String, default: '' },
    brand_voice: { type: String, default: '' },
    brand_profile: { type: brandProfileSchema, default: undefined },
    manager_id: { type: String, default: null },
    status: {
      type: String,
      enum: ['active', 'inactive', 'pending', 'onboarding', 'archived'],
      default: 'active',
    },
  },
  baseSchemaOptions
);

export const CompanyModel = mongoose.model('Company', companySchema);

const companyCommunicationSchema = new Schema(
  {
    _id: { type: String, default: uuidDefault },
    workspace_id: { type: String, required: true, index: true },
    company_id: { type: String, required: true, index: true },
    author_id: { type: String, default: null },
    author_name: { type: String, required: true },
    author_role: { type: String, required: true },
    visibility: { type: String, enum: ['internal', 'client'], default: 'client' },
    message: { type: String, required: true, trim: true },
  },
  baseSchemaOptions
);

companyCommunicationSchema.index({ workspace_id: 1, company_id: 1, created_at: -1 });

export const CompanyCommunicationModel = mongoose.model(
  'CompanyCommunication',
  companyCommunicationSchema
);
