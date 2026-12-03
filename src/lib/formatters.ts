import type { BookingStatus, ResourceType, UserRole } from '../types';

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  classroom: 'Classroom',
  computer_lab: 'Computer Lab',
  seminar_hall: 'Seminar Hall',
  meeting_room: 'Meeting Room',
  auditorium: 'Auditorium',
  sports_room: 'Sports Room',
  other: 'Other',
};

export const RESOURCE_TYPES: ResourceType[] = [
  'classroom',
  'computer_lab',
  'seminar_hall',
  'meeting_room',
  'auditorium',
  'sports_room',
  'other',
];

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; className: string; dotClassName: string }
> = {
  approved: {
    label: 'Approved',
    className:
      'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800/70',
    dotClassName: 'bg-emerald-600 dark:bg-emerald-400',
  },
  pending: {
    label: 'Pending',
    className:
      'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/50 dark:border-amber-800/70',
    dotClassName: 'bg-amber-600 dark:bg-amber-400',
  },
  rejected: {
    label: 'Rejected',
    className:
      'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-950/50 dark:border-rose-800/70',
    dotClassName: 'bg-rose-600 dark:bg-rose-400',
  },
  cancelled: {
    label: 'Cancelled',
    className:
      'text-slate-600 bg-slate-100 border-slate-200 dark:text-slate-300 dark:bg-slate-800/70 dark:border-slate-700',
    dotClassName: 'bg-slate-500 dark:bg-slate-400',
  },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  student: 'Student',
  staff: 'Staff',
  admin: 'Admin',
};

/**
 * Validates password strength: minimum 8 characters, at least one letter and one number.
 */
export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

/**
 * Generates and downloads a CSV file safely from tabular rows.
 */
export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
