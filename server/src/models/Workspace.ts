import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions, uuidDefault } from './schemaHelpers.js';

export interface WorkspaceDoc {
  _id: string;
  name: string;
  slug: string;
  owner_id: string;
  plan: string;
  enable_billing: boolean;
}

const workspaceSchema = new Schema<WorkspaceDoc>(
  {
    _id: { type: String, default: uuidDefault },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    owner_id: { type: String, required: true },
    plan: { type: String, default: 'Agency Operations' },
    enable_billing: { type: Boolean, default: false },
  },
  baseSchemaOptions
);

export const WorkspaceModel = mongoose.model<WorkspaceDoc>('Workspace', workspaceSchema);
