import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AppLayout } from '../../components/AppLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { ROLE_LABELS } from '../../lib/formatters';
import { getBookingErrorMessage, requireSupabase, supabase } from '../../lib/supabase';
import { formatRangePKT, isoToPktDate } from '../../lib/timezone';
import type { Booking, BookingStatus, Resource } from '../../types';

const PAGE_SIZE = 10;

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [resourceFilter, setResourceFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [userSearch, setUserSearch] = useState<string>('');
  const [page, setPage] = useState(1);

  const [decisionModal, setDecisionModal] = useState<{
    booking: Booking;
    nextStatus: 'approved' | 'rejected';
  } | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [updatingDecision, setUpdatingDecision] = useState(false);

  const fetchData = useCallback(async () => {
    if (!supabase) return;
    const [bRes, rRes] = await Promise.all([
      supabase
        .from('bookings')
        .select(
          'id, user_id, resource_id, start_time, end_time, reason, status, admin_note, created_at, updated_at, resources(id, name, type, location, capacity, is_active), profiles(id, full_name, email, university_id, role)'
        )
        .order('created_at', { ascending: false }),
      supabase
        .from('resources')
        .select('id, name, type, capacity, location, description, is_active, created_at')
        .order('name', { ascending: true }),
    ]);

    if (!bRes.error && bRes.data) {
      setBookings(bRes.data as unknown as Booking[]);
    }
    if (!rRes.error && rRes.data) {
      setResources(rRes.data as Resource[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();

    const client = supabase;
    if (!client) return;
    const channel = client
      .channel('admin-all-bookings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        fetchData();
      })
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [fetchData]);

  const pendingCount = useMemo(
    () => bookings.filter((b) => b.status === 'pending').length,
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const q = userSearch.trim().toLowerCase();

    return bookings
      .filter((b) => {
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (resourceFilter !== 'all' && b.resource_id !== resourceFilter) return false;
        if (dateFilter && isoToPktDate(b.start_time) !== dateFilter) return false;
        if (q) {
          const hay =
            `${b.profiles?.full_name ?? ''} ${b.profiles?.email ?? ''} ${b.profiles?.university_id ?? ''} ${b.reason}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Float pending requests to top when viewing 'all'
        if (statusFilter === 'all') {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (a.status !== 'pending' && b.status === 'pending') return 1;
        }
        return new Date(b.start_time).getTime() - new Date(a.start_time).getTime();
      });
  }, [bookings, statusFilter, resourceFilter, dateFilter, userSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filteredBookings.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const openDecisionModal = (booking: Booking, nextStatus: 'approved' | 'rejected') => {
    setAdminNote(booking.admin_note ?? '');
    setDecisionModal({ booking, nextStatus });
  };

  const handleConfirmDecision = async () => {
    if (!decisionModal) return;
    setUpdatingDecision(true);
    try {
      const client = requireSupabase();
      const { error } = await client
        .from('bookings')
        .update({
          status: decisionModal.nextStatus,
          admin_note: adminNote.trim() || null,
        })
        .eq('id', decisionModal.booking.id);

      if (error) throw error;

      toast.success(
        decisionModal.nextStatus === 'approved'
          ? 'Booking approved and requester notified.'
          : 'Booking rejected and slot released.'
      );
      setDecisionModal(null);
      await fetchData();
    } catch (err) {
      toast.error(getBookingErrorMessage(err));
    } finally {
      setUpdatingDecision(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Manage Bookings
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Review pending requests, approve or reject room reservations, and add optional admin
              notes.
            </p>
          </div>
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending');
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === 'pending'
                  ? 'border-amber-600 bg-amber-600 text-white'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span className="font-mono tabular-nums">
                {pendingCount} Pending {pendingCount === 1 ? 'Request' : 'Requests'}
              </span>
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => {
                setUserSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search user, ID, email, reason..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as BookingStatus | 'all');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending only</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            aria-label="Filter by resource"
            value={resourceFilter}
            onChange={(e) => {
              setResourceFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="all">All resources</option>
            {resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <input
              aria-label="Filter by PKT date"
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs font-medium text-teal-800 hover:underline dark:text-teal-400"
              >
                Clear
              </button>
            )}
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
              No bookings match these filters
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {paginated.map((booking) => {
              const isPending = booking.status === 'pending';

              return (
                <article
                  key={booking.id}
                  className={`rounded-xl border p-5 transition-colors ${
                    isPending
                      ? 'border-amber-300 bg-amber-50/35 dark:border-amber-800/80 dark:bg-amber-950/20'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          {booking.resources?.name ?? 'Room'}
                        </h2>
                        <StatusBadge status={booking.status} />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-medium text-slate-900 dark:text-white">
                          {booking.profiles?.full_name ?? 'Unknown User'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {booking.profiles ? ROLE_LABELS[booking.profiles.role] : 'Student'}
                        </span>
                        {booking.profiles?.university_id && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{booking.profiles.university_id}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{booking.profiles?.email}</span>
                      </div>

                      <p className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {formatRangePKT(booking.start_time, booking.end_time)}
                      </p>

                      <p className="pt-1 text-sm text-slate-700 dark:text-slate-200">
                        {booking.reason}
                      </p>

                      {booking.admin_note && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-semibold">Admin note:</span> {booking.admin_note}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {booking.status !== 'approved' && booking.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => openDecisionModal(booking, 'approved')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      {booking.status !== 'rejected' && booking.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => openDecisionModal(booking, 'rejected')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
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

      {/* Approve / Reject Modal with Optional Note */}
      {decisionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {decisionModal.nextStatus === 'approved' ? 'Approve Booking' : 'Reject Booking'}
              </h2>
              <button
                type="button"
                onClick={() => setDecisionModal(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {decisionModal.booking.resources?.name} ·{' '}
              <span className="font-mono text-xs">
                {formatRangePKT(
                  decisionModal.booking.start_time,
                  decisionModal.booking.end_time
                )}
              </span>
            </p>

            <div className="mt-4">
              <label
                htmlFor="admin-decision-note"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Optional note for requester
              </label>
              <textarea
                id="admin-decision-note"
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder={
                  decisionModal.nextStatus === 'approved'
                    ? 'e.g. Keys available at Block B reception 10 mins prior.'
                    : 'e.g. Reserved for departmental examination.'
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDecisionModal(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updatingDecision}
                onClick={handleConfirmDecision}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                  decisionModal.nextStatus === 'approved'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-rose-700 hover:bg-rose-800'
                }`}
              >
                {updatingDecision && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {decisionModal.nextStatus === 'approved' ? 'Confirm Approval' : 'Confirm Rejection'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
