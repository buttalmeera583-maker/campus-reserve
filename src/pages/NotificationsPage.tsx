import { useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useNotifications } from '../hooks/useNotifications';
import { formatDateTimePKT } from '../lib/timezone';

export default function NotificationsPage() {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead } = useNotifications();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Notifications
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Real-time alerts for submitted, approved, rejected, and cancelled bookings.
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <CheckCheck className="h-4 w-4" />
              <span>Mark all as read</span>
            </button>
          )}
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === 'all'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === 'unread'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <Bell className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
              {filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Status changes to your room reservations will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {visible.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center ${
                  item.is_read ? '' : 'bg-teal-50/35 dark:bg-teal-950/20'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </h2>
                    {!item.is_read && (
                      <span className="text-[11px] font-semibold text-teal-800 dark:text-teal-400">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{item.message}</p>
                  <p className="font-mono text-xs text-slate-400">
                    {formatDateTimePKT(item.created_at)}
                  </p>
                </div>

                {!item.is_read && (
                  <button
                    type="button"
                    onClick={() => markAsRead(item.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Mark read</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
