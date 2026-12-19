export const APPLICATION_STATUSES = ['Applied', 'Interview', 'Offer', 'Rejected'];

export const STATUS_META = {
  Applied: {
    label: 'Applied',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    text: '#1d4ed8',
    bar: '#3b82f6',
  },
  Interview: {
    label: 'Interview',
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fde68a',
    text: '#b45309',
    bar: '#f59e0b',
  },
  Offer: {
    label: 'Offer',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    text: '#047857',
    bar: '#10b981',
  },
  Rejected: {
    label: 'Rejected',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    text: '#b91c1c',
    bar: '#ef4444',
  },
};

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest applied' },
  { value: 'oldest', label: 'Oldest applied' },
  { value: 'company', label: 'Company (A–Z)' },
  { value: 'status', label: 'Status' },
  { value: 'updated', label: 'Recently updated' },
];
