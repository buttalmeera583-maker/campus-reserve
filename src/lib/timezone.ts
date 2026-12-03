/**
 * Single campus timezone: Asia/Karachi (PKT, permanent UTC+05:00 with no DST).
 * All date/time inputs and displays convert strictly against Asia/Karachi
 * so a 09:00 booking always shows as 09:00 PKT regardless of client OS timezone.
 */
export const CAMPUS_TIMEZONE = 'Asia/Karachi';
export const CAMPUS_UTC_OFFSET = '+05:00';

/**
 * Returns today's date in Asia/Karachi formatted as YYYY-MM-DD.
 */
export function getTodayPKT(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CAMPUS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Returns a date offset by `days` from today in Asia/Karachi as YYYY-MM-DD.
 */
export function getOffsetDatePKT(days: number): string {
  const today = getTodayPKT();
  const base = new Date(`${today}T12:00:00${CAMPUS_UTC_OFFSET}`);
  base.setUTCDate(base.getUTCDate() + days);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CAMPUS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(base);
}

/**
 * Returns current time in Asia/Karachi formatted as HH:MM (24-hour).
 */
export function getNowTimePKT(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: CAMPUS_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

/**
 * Converts a PKT date ("YYYY-MM-DD") and time ("HH:MM") into a UTC ISO string
 * suitable for PostgreSQL `timestamptz` columns.
 */
export function pktToIsoString(dateStr: string, timeStr: string): string {
  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  const parsed = new Date(`${dateStr}T${normalizedTime}${CAMPUS_UTC_OFFSET}`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date or time provided.');
  }
  return parsed.toISOString();
}

/**
 * Extracts PKT date ("YYYY-MM-DD") from an ISO timestamp.
 */
export function isoToPktDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CAMPUS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

/**
 * Extracts PKT 24h time ("HH:MM") from an ISO timestamp.
 */
export function isoToPktTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: CAMPUS_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/**
 * Formats an ISO timestamp for display in PKT, e.g. "04 Dec 2026".
 */
export function formatDatePKT(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: CAMPUS_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

/**
 * Formats an ISO timestamp time in PKT, e.g. "09:00".
 */
export function formatTimePKT(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: CAMPUS_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/**
 * Formats a full date + time range in PKT, e.g. "04 Dec 2026 · 09:00 – 11:00 PKT".
 */
export function formatRangePKT(startIso: string, endIso: string): string {
  const startDate = formatDatePKT(startIso);
  const startTime = formatTimePKT(startIso);
  const endTime = formatTimePKT(endIso);
  return `${startDate} · ${startTime} – ${endTime} PKT`;
}

/**
 * Formats relative or compact timestamp in PKT for notifications.
 */
export function formatDateTimePKT(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: CAMPUS_TIMEZONE,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso)) + ' PKT';
}

/**
 * Returns minutes from midnight (0..1440) in Asia/Karachi for timeline rendering.
 */
export function getMinutesInDayPKT(iso: string): number {
  const time = isoToPktTime(iso);
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Checks whether two [start, end) intervals overlap.
 * Back-to-back intervals (10:00-11:00 and 11:00-12:00) do NOT overlap.
 */
export function intervalsOverlap(
  aStartIso: string,
  aEndIso: string,
  bStartIso: string,
  bEndIso: string
): boolean {
  const aStart = new Date(aStartIso).getTime();
  const aEnd = new Date(aEndIso).getTime();
  const bStart = new Date(bStartIso).getTime();
  const bEnd = new Date(bEndIso).getTime();
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Calculates duration in hours between two ISO timestamps.
 */
export function getDurationHours(startIso: string, endIso: string): number {
  const diffMs = new Date(endIso).getTime() - new Date(startIso).getTime();
  return Math.max(0, diffMs / (1000 * 60 * 60));
}
