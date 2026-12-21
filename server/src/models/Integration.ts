import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions, uuidDefault } from './schemaHelpers.js';

export interface IntegrationDoc {
  _id: string;
  workspace_id: string;
  provider: 'firebase';
  project_id: string;
  storage_bucket: string;
  client_email: string;
  encrypted_private_key: string;
  verified: boolean;
  last_verified_at?: string | null;
  connected_by?: string | null;
}

const integrationSchema = new Schema<IntegrationDoc>(
  {
    _id: { type: String, default: uuidDefault },
    workspace_id: { type: String, required: true, index: true },
    provider: { type: String, enum: ['firebase'], required: true },
    project_id: { type: String, required: true, trim: true },
    storage_bucket: { type: String, default: '', trim: true },
    client_email: { type: String, required: true, trim: true },
    encrypted_private_key: { type: String, required: true, select: false },
    verified: { type: Boolean, default: false },
    last_verified_at: { type: String, default: null },
    connected_by: { type: String, default: null },
  },
  baseSchemaOptions
);

integrationSchema.index({ workspace_id: 1, provider: 1 }, { unique: true });

export const IntegrationModel = mongoose.model<IntegrationDoc>('Integration', integrationSchema);
