import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions, uuidDefault } from './schemaHelpers.js';

export type ServerRole = 'super_admin' | 'company_manager' | 'team_member' | 'client';

export interface UserDoc {
  _id: string;
  workspace_id: string;
  email: string;
  username?: string | null;
  passwordHash: string;
  full_name: string;
  role: ServerRole;
  assigned_company_ids: string[];
  status: 'active' | 'invited' | 'deactivated';
  created_by_admin?: boolean;
  firebase_uid?: string | null;
  avatar_url?: string | null;
  job_title?: string | null;
  timezone: string;
  last_active_at?: string | null;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: Date | null;
  created_at: string;
  updated_at: string;
}

const userSchema = new Schema<UserDoc>(
  {
    _id: { type: String, default: uuidDefault },
    workspace_id: { type: String, required: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, unique: true, sparse: true, lowercase: true, trim: true, default: undefined },
    passwordHash: { type: String, required: true, select: false },
    full_name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['super_admin', 'company_manager', 'team_member', 'client'],
      default: 'team_member',
      index: true,
    },
    assigned_company_ids: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['active', 'invited', 'deactivated'],
      default: 'active',
    },
    created_by_admin: { type: Boolean, default: false },
    firebase_uid: { type: String, default: null },
    avatar_url: { type: String, default: null },
    job_title: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },
    last_active_at: { type: String, default: null },
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpiresAt: { type: Date, default: null, select: false },
  },
  baseSchemaOptions
);

export const UserModel = mongoose.model<UserDoc>('User', userSchema);
