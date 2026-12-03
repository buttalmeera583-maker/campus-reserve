import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

/**
 * Optional configuration flag to restrict sign-ups to a specific domain
 * (e.g. "arid.edu.pk"). Default off when empty.
 */
export const ALLOWED_EMAIL_DOMAIN =
  (import.meta.env.VITE_ALLOWED_EMAIL_DOMAIN as string | undefined)?.trim().toLowerCase() ?? '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('your-project-id');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Returns the configured Supabase client or throws a clear error if missing.
 */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

/**
 * Maps Supabase / PostgreSQL error codes into clean user-facing messages.
 * Specifically catches 23P01 (exclusion_violation) for double-booking attempts.
 */
export function getBookingErrorMessage(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return 'An unexpected error occurred. Please try again.';
  }

  const err = error as { code?: string; message?: string; details?: string };
  const msg = (err.message ?? '').toLowerCase();

  if (err.code === '23P01' || msg.includes('bookings_no_overlap') || msg.includes('exclusion')) {
    return 'This room is already booked for that time. Please choose another slot.';
  }
  if (msg.includes('bookings_end_after_start') || msg.includes('end time must be after start time')) {
    return 'End time must be after start time.';
  }
  if (msg.includes('bookings_max_8_hours') || msg.includes('exceed 8 hours')) {
    return 'A single booking cannot exceed 8 hours.';
  }
  if (msg.includes('cannot start in the past')) {
    return 'Bookings cannot start in the past.';
  }
  if (msg.includes('after it has already started')) {
    return 'Cannot modify or cancel a booking after it has already started.';
  }
  if (err.code === '23505') {
    return 'A record with that name already exists.';
  }
  if (err.code === '42501') {
    return 'You do not have permission to perform this action.';
  }

  return err.message || 'Operation failed. Please check your inputs and try again.';
}
