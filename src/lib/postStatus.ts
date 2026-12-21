import { PostStatus } from '../types';

export type PostStatusFilterValue = PostStatus | 'all';

export interface PostStatusStyle {
  label: string;
  bg: string;
  text: string;
  dot: string;
  border: string;
}

export const POST_STATUS_STYLES: Record<PostStatusFilterValue, PostStatusStyle> = {
  all: {
    label: 'All Statuses',
    bg: '#FAFAFA',
    text: '#525252',
    dot: '#737373',
    border: '#E5E5E5',
  },
  draft: {
    label: 'Draft',
    bg: '#F5F5F5',
    text: '#404040',
    dot: '#737373',
    border: '#D4D4D4',
  },
  internal_review: {
    label: 'Internal Review',
    bg: '#F2F2F2',
    text: '#333333',
    dot: '#525252',
    border: '#D4D4D4',
  },
  pending_approval: {
    label: 'Client Approval',
    bg: '#F4F2ED',
    text: '#44403C',
    dot: '#78716C',
    border: '#DDD8CE',
  },
  changes_requested: {
    label: 'Revision Requested',
    bg: '#F5ECEC',
    text: '#4B3434',
    dot: '#8A5A5A',
    border: '#E5D0D0',
  },
  rejected: {
    label: 'Rejected',
    bg: '#F5ECEC',
    text: '#991B1B',
    dot: '#991B1B',
    border: '#E5D0D0',
  },
  approved: {
    label: 'Approved',
    bg: '#EDF3EF',
    text: '#2F3E34',
    dot: '#5C6F63',
    border: '#D1DBD4',
  },
  ready_to_publish: {
    label: 'Ready to Publish',
    bg: '#EDF3EF',
    text: '#2F3E34',
    dot: '#2F3E34',
    border: '#D1DBD4',
  },
  scheduled: {
    label: 'Scheduled',
    bg: '#EEF2F6',
    text: '#374151',
    dot: '#6B7280',
    border: '#D5DEE7',
  },
  publishing: {
    label: 'Publishing',
    bg: '#EEEEEE',
    text: '#171717',
    dot: '#171717',
    border: '#D4D4D4',
  },
  published: {
    label: 'Published',
    bg: '#EDF3EF',
    text: '#2F3E34',
    dot: '#5C6F63',
    border: '#D1DBD4',
  },
  failed: {
    label: 'Failed',
    bg: '#F5ECEC',
    text: '#4B3434',
    dot: '#8A5A5A',
    border: '#E5D0D0',
  },
  cancelled: {
    label: 'Cancelled',
    bg: '#F5F5F5',
    text: '#737373',
    dot: '#A3A3A3',
    border: '#E5E5E5',
  },
};

export const POST_STATUS_OPTIONS: PostStatusFilterValue[] = [
  'all',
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
];

export const CALENDAR_LEGEND_STATUSES: PostStatus[] = [
  'scheduled',
  'draft',
  'internal_review',
  'pending_approval',
  'approved',
  'published',
  'failed',
];
