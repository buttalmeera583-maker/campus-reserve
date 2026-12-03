import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CalendarCheck, CalendarPlus, Clock, MapPin } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../hooks/useNotifications';
import { supabase } from '../lib/supabase';
import { formatDateTimePKT, formatRangePKT } from '../lib/timezone';
import type { Booking } from '../types';

export default function DashboardPage() {
  const { user, profile } = useAuth();
  const { notifications, unreadCount, markAsRead } = useNotifications();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMyBookings = useCallback(async () => {
    if (!supabase || !user?.id) return;
    const { data, error } = await supabase
      .from('bookings')
      .select(
        'id, user_id, resource_id, start_time, end_time, reason, status, admin_note, created_at, updated_at, resources(id, name, type, location, capacity, is_active)'
      )
      .eq('user_id', user.id)
      .order('start_time', { ascending: true });

    if (!error && data) {
      setBookings(data as unknown as Booking[]);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    fetchMyBookings();
    const client = supabase;
    if (!client || !user?.id) return;

    const channel = client
      .channel(`dashboard-bookings-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `user_id=eq.${user.id}` },
        () => {
          fetchMyBookings();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [user?.id, fetchMyBookings]);

  const nowMs = Date.now();
  const upcomingBookings = bookings.filter(
    (b) => new Date(b.end_time).getTime() > nowMs && (b.status === 'pending' || b.status === 'approved')
  );
  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const approvedCount = bookings.filter((b) => b.status === 'approved').length;
  const nextBooking = upcomingBookings[0] ?? null;

  const firstName = (profile?.full_name || 'Campus Member').split(' ')[0];

  return (
    <AppLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Manage your Arid University room reservations and check upcoming campus bookings.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/resources"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Browse Rooms
            </Link>
            <Link
              to="/book"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-900 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <CalendarPlus className="h-4 w-4" />
              <span>Book a Room</span>
            </Link>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Upcoming Active Bookings
            </p>
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums dark:text-white">
              {loading ? '—' : upcomingBookings.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pending or approved future slots
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pending Approval
            </p>
            <p className="mt-2 font-mono text-3xl font-semibold text-amber-600 tabular-nums dark:text-amber-400">
              {loading ? '—' : pendingCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Awaiting administrator review
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Approved Bookings
            </p>
            <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
              {loading ? '—' : approvedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Confirmed reservations
            </p>
          </div>
        </div>

        {/* Next Booking + Recent Notifications */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Next Booking */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Next Scheduled Booking
              </h2>
              <Link
                to="/my-bookings"
                className="text-xs font-semibold text-teal-800 hover:underline dark:text-teal-400"
              >
                All bookings →
              </Link>
            </div>

            {loading ? (
              <div className="mt-5 space-y-3 animate-pulse">
                <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-72 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-16 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
              </div>
            ) : nextBooking ? (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                      {nextBooking.resources?.name ?? 'Campus Room'}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {nextBooking.resources?.location ?? 'Arid University'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3.5 w-3.5" />
                        {formatRangePKT(nextBooking.start_time, nextBooking.end_time)}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={nextBooking.status} />
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Reason</p>
                  <p className="mt-1">{nextBooking.reason}</p>
                </div>

                {nextBooking.admin_note && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-semibold">Admin note:</span> {nextBooking.admin_note}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-6 flex flex-col items-start rounded-lg border border-dashed border-slate-300 p-6 dark:border-slate-700">
                <CalendarCheck className="h-8 w-8 text-slate-400" />
                <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">
                  You have no upcoming bookings
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Search available classrooms, computer labs, or halls to schedule your next
                  session.
                </p>
                <Link
                  to="/book"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-900 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  <span>Book a room now</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </section>

          {/* Recent Notifications */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Recent Notifications
                </h2>
                {unreadCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-amber-600 tabular-nums dark:text-amber-400">
                    ({unreadCount} unread)
                  </span>
                )}
              </div>
              <Link
                to="/notifications"
                className="text-xs font-semibold text-teal-800 hover:underline dark:text-teal-400"
              >
                View all →
              </Link>
            </div>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.length === 0 ? (
                <div className="py-8 text-center">
                  <Bell className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    No notifications yet. Booking updates appear here in real time.
                  </p>
                </div>
              ) : (
                notifications.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!item.is_read) markAsRead(item.id);
                    }}
                    className={`block w-full py-3 text-left transition-colors ${
                      item.is_read ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </span>
                      {!item.is_read && (
                        <span className="text-[11px] font-medium text-teal-800 dark:text-teal-400">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.message}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-slate-400">
                      {formatDateTimePKT(item.created_at)}
                    </p>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
