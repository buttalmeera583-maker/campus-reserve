import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CalendarCheck2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppLayout } from '../components/AppLayout';
import { RoomDayTimeline } from '../components/RoomDayTimeline';
import { useAuth } from '../context/AuthContext';
import { useRealtimeAvailability } from '../hooks/useRealtimeAvailability';
import { RESOURCE_TYPE_LABELS } from '../lib/formatters';
import { getBookingErrorMessage, requireSupabase, supabase } from '../lib/supabase';
import {
  getDurationHours,
  getTodayPKT,
  isoToPktDate,
  isoToPktTime,
  pktToIsoString,
} from '../lib/timezone';
import type { Booking } from '../types';

export default function BookResourcePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { resources, availabilitySlots, loading: loadingResources, refresh } =
    useRealtimeAvailability();

  const editId = searchParams.get('editId');
  const paramResourceId = searchParams.get('resourceId') ?? '';
  const paramDate = searchParams.get('date') ?? getTodayPKT();
  const paramStart = searchParams.get('start') ?? '09:00';
  const paramEnd = searchParams.get('end') ?? '10:00';

  const activeResources = useMemo(
    () => resources.filter((r) => r.is_active),
    [resources]
  );

  const [resourceId, setResourceId] = useState(paramResourceId);
  const [date, setDate] = useState(paramDate);
  const [startTime, setStartTime] = useState(paramStart);
  const [endTime, setEndTime] = useState(paramEnd);
  const [reason, setReason] = useState('');
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editId));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<string | null>(null);

  // Set default resource when resources finish loading (if creating new booking)
  useEffect(() => {
    if (!editId && !resourceId && activeResources.length > 0) {
      setResourceId(activeResources[0].id);
    }
  }, [editId, resourceId, activeResources]);

  // Load existing booking when editing
  useEffect(() => {
    const client = supabase;
    if (!editId || !client || !user?.id) {
      setLoadingEdit(false);
      return;
    }

    let cancelled = false;
    const loadBooking = async () => {
      const { data, error } = await client
        .from('bookings')
        .select('*')
        .eq('id', editId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (cancelled) return;
      if (error || !data) {
        toast.error('Booking could not be loaded for editing.');
        navigate('/my-bookings', { replace: true });
        return;
      }

      const b = data as Booking;
      if (new Date(b.start_time).getTime() <= Date.now()) {
        toast.error('Cannot edit a booking after it has started.');
        navigate('/my-bookings', { replace: true });
        return;
      }

      setResourceId(b.resource_id);
      setDate(isoToPktDate(b.start_time));
      setStartTime(isoToPktTime(b.start_time));
      setEndTime(isoToPktTime(b.end_time));
      setReason(b.reason);
      setEditingStatus(b.status);
      setLoadingEdit(false);
    };

    loadBooking();
    return () => {
      cancelled = true;
    };
  }, [editId, user?.id, navigate]);

  const selectedResource = useMemo(
    () => resources.find((r) => r.id === resourceId) ?? null,
    [resources, resourceId]
  );

  const resourceSlots = useMemo(
    () => availabilitySlots.filter((s) => s.resource_id === resourceId),
    [availabilitySlots, resourceId]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!resourceId) {
      setFormError('Please select a room or resource.');
      return;
    }
    if (!date || !startTime || !endTime) {
      setFormError('Please choose a date, start time, and end time.');
      return;
    }
    if (endTime <= startTime) {
      setFormError('End time must be after start time.');
      return;
    }

    let startIso: string;
    let endIso: string;
    try {
      startIso = pktToIsoString(date, startTime);
      endIso = pktToIsoString(date, endTime);
    } catch {
      setFormError('Invalid date or time format.');
      return;
    }

    if (new Date(startIso).getTime() < Date.now() - 60_000) {
      setFormError('Bookings cannot start in the past.');
      return;
    }

    const durationHours = getDurationHours(startIso, endIso);
    if (durationHours > 8) {
      setFormError('A single booking cannot exceed 8 hours.');
      return;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setFormError('Please provide a reason for this booking.');
      return;
    }

    if (!user?.id) {
      setFormError('You must be signed in to book a room.');
      return;
    }

    setSubmitting(true);
    try {
      const client = requireSupabase();

      if (editId) {
        const { error } = await client
          .from('bookings')
          .update({
            resource_id: resourceId,
            start_time: startIso,
            end_time: endIso,
            reason: trimmedReason,
          })
          .eq('id', editId)
          .eq('user_id', user.id);

        if (error) throw error;
        toast.success(
          editingStatus === 'approved'
            ? 'Booking updated and resubmitted for approval.'
            : 'Booking updated successfully.'
        );
      } else {
        const { error } = await client.from('bookings').insert({
          user_id: user.id,
          resource_id: resourceId,
          start_time: startIso,
          end_time: endIso,
          reason: trimmedReason,
        });

        if (error) throw error;
        toast.success('Booking request submitted!');
      }

      await refresh();
      navigate('/my-bookings');
    } catch (err) {
      const friendly = getBookingErrorMessage(err);
      setFormError(friendly);
      toast.error(friendly);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link
              to="/resources"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to rooms</span>
            </Link>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {editId ? 'Edit Booking Request' : 'Book a Campus Resource'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              All times are scheduled in Arid University local time (Asia/Karachi, PKT).
            </p>
          </div>
        </div>

        {loadingResources || loadingEdit ? (
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Form */}
            <form
              onSubmit={handleSubmit}
              className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900"
            >
              {editingStatus === 'approved' && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  Editing an approved booking will return its status to Pending for administrator
                  re-review.
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="book-resource"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Room or Resource
                </label>
                <select
                  id="book-resource"
                  required
                  value={resourceId}
                  onChange={(e) => setResourceId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="" disabled>
                    Select a room...
                  </option>
                  {activeResources.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({RESOURCE_TYPE_LABELS[r.type]}, {r.capacity} seats)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="book-date"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Date (PKT)
                </label>
                <input
                  id="book-date"
                  type="date"
                  required
                  min={getTodayPKT()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="book-start"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Start Time (PKT)
                  </label>
                  <input
                    id="book-start"
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="book-end"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    End Time (PKT)
                  </label>
                  <input
                    id="book-end"
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="book-reason"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Purpose / Reason
                </label>
                <textarea
                  id="book-reason"
                  rows={3}
                  required
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. CS-402 Final Year Project presentation & viva rehearsal"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Max 8 hours per booking. Back-to-back slots (e.g. 10:00–11:00 then 11:00–12:00)
                  are permitted.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Link
                  to="/my-bookings"
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-900 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CalendarCheck2 className="h-4 w-4" />
                  )}
                  <span>
                    {submitting
                      ? 'Saving...'
                      : editId
                        ? 'Save Changes'
                        : 'Submit Booking Request'}
                  </span>
                </button>
              </div>
            </form>

            {/* Right Column: Room Details + Live Day Timeline */}
            <div className="space-y-5 lg:col-span-6">
              {selectedResource && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs font-medium text-teal-800 dark:text-teal-400">
                    {RESOURCE_TYPE_LABELS[selectedResource.type]}
                  </p>
                  <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {selectedResource.name}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>{selectedResource.location}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Capacity {selectedResource.capacity}
                    </span>
                  </div>
                  {selectedResource.description && (
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      {selectedResource.description}
                    </p>
                  )}
                </div>
              )}

              {selectedResource && date && (
                <RoomDayTimeline
                  resourceName={selectedResource.name}
                  date={date}
                  slots={resourceSlots}
                  selectedStartTime={startTime}
                  selectedEndTime={endTime}
                  excludeBookingId={editId ?? undefined}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
