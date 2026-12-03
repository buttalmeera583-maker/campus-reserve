import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  MapPin,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AppLayout } from '../components/AppLayout';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRealtimeAvailability } from '../hooks/useRealtimeAvailability';
import { getBookingErrorMessage, requireSupabase, supabase } from '../lib/supabase';
import { formatRangePKT, getDurationHours } from '../lib/timezone';
import type { Booking, BookingStatus } from '../types';

const PAGE_SIZE = 8;

type TimeTab = 'upcoming' | 'past' | 'all';

export default function MyBookingsPage() {
  const { user } = useAuth();
  const { removeSlotLocally, refresh: refreshAvailability } = useRealtimeAvailability();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeTab, setTimeTab] = useState<TimeTab>('upcoming');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);

  const [confirmAction, setConfirmAction] = useState<{
    type: 'cancel' | 'delete';
    booking: Booking;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchBookings = useCallback(async () => {
    if (!supabase || !user?.id) return;
    const { data, error } = await supabase
      .from('bookings')
      .select(
        'id, user_id, resource_id, start_time, end_time, reason, status, admin_note, created_at, updated_at, resources(id, name, type, location, capacity, is_active)'
      )
      .eq('user_id', user.id)
      .order('start_time', { ascending: false });

    if (!error && data) {
      setBookings(data as unknown as Booking[]);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    fetchBookings();

    const client = supabase;
    if (!client || !user?.id) return;
    const channel = client
      .channel(`my-bookings-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `user_id=eq.${user.id}` },
        () => {
          fetchBookings();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [user?.id, fetchBookings]);

  const filteredBookings = useMemo(() => {
    const nowMs = Date.now();
    const q = searchText.trim().toLowerCase();

    return bookings
      .filter((b) => {
        const endMs = new Date(b.end_time).getTime();
        if (timeTab === 'upcoming' && endMs <= nowMs) return false;
        if (timeTab === 'past' && endMs > nowMs) return false;
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (q) {
          const hay = `${b.resources?.name ?? ''} ${b.resources?.location ?? ''} ${b.reason}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aTime = new Date(a.start_time).getTime();
        const bTime = new Date(b.start_time).getTime();
        return timeTab === 'upcoming' ? aTime - bTime : bTime - aTime;
      });
  }, [bookings, timeTab, statusFilter, searchText]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filteredBookings.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleConfirm = async () => {
    if (!confirmAction || !user?.id) return;
    const { type, booking } = confirmAction;
    setActionLoading(true);

    try {
      const client = requireSupabase();

      if (type === 'cancel') {
        const { error } = await client
          .from('bookings')
          .update({ status: 'cancelled' })
          .eq('id', booking.id)
          .eq('user_id', user.id);

        if (error) throw error;

        // Instant local update + availability sync (no refresh required)
        setBookings((prev) =>
          prev.map((b) => (b.id === booking.id ? { ...b, status: 'cancelled' } : b))
        );
        removeSlotLocally(booking.id);
        toast.success('Booking cancelled. The room slot is now open.');
      } else {
        const { error } = await client
          .from('bookings')
          .delete()
          .eq('id', booking.id)
          .eq('user_id', user.id);

        if (error) throw error;

        // Instant local update + availability sync (no refresh required)
        setBookings((prev) => prev.filter((b) => b.id !== booking.id));
        removeSlotLocally(booking.id);
        toast.success('Booking deleted and time slot freed.');
      }

      await refreshAvailability();
      setConfirmAction(null);
    } catch (err) {
      toast.error(getBookingErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Track approval status, modify upcoming reservations, or cancel to release slots.
            </p>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-900 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <CalendarPlus className="h-4 w-4" />
            <span>Book a Room</span>
          </Link>
        </div>

        {/* Tabs & Filters */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(['upcoming', 'past', 'all'] as TimeTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setTimeTab(tab);
                  setPage(1);
                }}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                  timeTab === tab
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setPage(1);
                }}
                placeholder="Search room or reason..."
                className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <select
              aria-label="Filter by booking status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as BookingStatus | 'all');
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Bookings List */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
              No bookings in this view
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {timeTab === 'upcoming'
                ? 'You do not have any upcoming room reservations matching these filters.'
                : 'No bookings match your selected filters.'}
            </p>
            <Link
              to="/resources"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-800 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-900 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Browse available rooms
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {paginated.map((booking) => {
              const isBeforeStart = new Date(booking.start_time).getTime() > Date.now();
              const isActiveStatus = booking.status === 'pending' || booking.status === 'approved';
              const canEditOrCancel = isBeforeStart && isActiveStatus;
              const canDelete = isBeforeStart && booking.status !== 'rejected';
              const durationHrs = getDurationHours(booking.start_time, booking.end_time);

              return (
                <article
                  key={booking.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          {booking.resources?.name ?? 'Campus Resource'}
                        </h2>
                        <StatusBadge status={booking.status} />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {booking.resources?.location ?? 'Arid University'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {formatRangePKT(booking.start_time, booking.end_time)} ({durationHrs.toFixed(1)}h)
                        </span>
                      </div>

                      <p className="pt-1 text-sm text-slate-700 dark:text-slate-300">
                        {booking.reason}
                      </p>

                      {booking.admin_note && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-semibold">Admin note:</span> {booking.admin_note}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {canEditOrCancel && (
                        <Link
                          to={`/book?editId=${booking.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Link>
                      )}
                      {canEditOrCancel && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'cancel', booking })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'delete', booking })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'cancel' ? 'Cancel this booking?' : 'Delete this booking?'
        }
        description={
          confirmAction?.type === 'cancel'
            ? `Cancelling "${confirmAction.booking.resources?.name ?? 'this room'}" will immediately free the time slot for other campus members.`
            : `Deleting "${confirmAction?.booking.resources?.name ?? 'this booking'}" permanently removes this record and frees the time slot immediately.`
        }
        confirmLabel={confirmAction?.type === 'cancel' ? 'Yes, Cancel Booking' : 'Yes, Delete'}
        cancelLabel="Keep Booking"
        loading={actionLoading}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </AppLayout>
  );
}
