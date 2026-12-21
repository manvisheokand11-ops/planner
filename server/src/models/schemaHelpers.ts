import crypto from 'node:crypto';

export const baseSchemaOptions = {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  versionKey: false,
  toJSON: {
    virtuals: true,
    transform: (_doc: unknown, ret: Record<string, unknown>) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.passwordHash;
      delete ret.resetTokenHash;
      return ret;
    },
  },
} as const;

export function uuidDefault() {
  return crypto.randomUUID();
}
