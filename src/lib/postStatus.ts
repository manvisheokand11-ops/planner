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
    bg: '#F5F0E6',
    text: '#81766B',
    dot: '#9A8E82',
    border: '#D8CCBB',
  },
  draft: {
    label: 'Draft',
    bg: '#EAE1D2',
    text: '#59483B',
    dot: '#806451',
    border: '#D8CCBB',
  },
  internal_review: {
    label: 'Internal Review',
    bg: '#EFE6D8',
    text: '#5A4738',
    dot: '#B99A72',
    border: '#D8CCBB',
  },
  pending_approval: {
    label: 'Client Approval',
    bg: '#F3E4DB',
    text: '#7D4E38',
    dot: '#C18A70',
    border: '#DFC4B6',
  },
  changes_requested: {
    label: 'Revision Requested',
    bg: '#F4DFD8',
    text: '#7F4236',
    dot: '#C18A70',
    border: '#DFBFB5',
  },
  rejected: {
    label: 'Rejected',
    bg: '#F5E4E1',
    text: '#8A3B31',
    dot: '#9E4738',
    border: '#DFBFB9',
  },
  approved: {
    label: 'Approved',
    bg: '#E7ECE4',
    text: '#465740',
    dot: '#82947B',
    border: '#C8D3C2',
  },
  ready_to_publish: {
    label: 'Ready to Publish',
    bg: '#E7ECE4',
    text: '#3F4F39',
    dot: '#6E8267',
    border: '#C8D3C2',
  },
  scheduled: {
    label: 'Scheduled',
    bg: '#EDE4D6',
    text: '#49372F',
    dot: '#B99A72',
    border: '#D8C7AE',
  },
  publishing: {
    label: 'Publishing',
    bg: '#E3D7C5',
    text: '#302720',
    dot: '#49372F',
    border: '#C9BA9F',
  },
  published: {
    label: 'Published',
    bg: '#E2EAE0',
    text: '#3D5038',
    dot: '#82947B',
    border: '#C2D0BD',
  },
  failed: {
    label: 'Failed',
    bg: '#F5E4E1',
    text: '#7D352B',
    dot: '#9E4738',
    border: '#DFBFB9',
  },
  cancelled: {
    label: 'Cancelled',
    bg: '#F0EAE0',
    text: '#81766B',
    dot: '#A89C90',
    border: '#D8CCBB',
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
