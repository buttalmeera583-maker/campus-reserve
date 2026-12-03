import { useCallback, useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import { AppLayout } from '../../components/AppLayout';
import { ROLE_LABELS, downloadCsv } from '../../lib/formatters';
import { supabase } from '../../lib/supabase';
import { getOffsetDatePKT, getTodayPKT } from '../../lib/timezone';
import type { BookingReportData, BookingStatus } from '../../types';

const STATUS_COLORS: Record<BookingStatus, string> = {
  approved: '#16a34a',
  pending: '#d97706',
  rejected: '#dc2626',
  cancelled: '#64748b',
};

export default function AdminReportsPage() {
  const [startDate, setStartDate] = useState(() => getOffsetDatePKT(-29));
  const [endDate, setEndDate] = useState(() => getTodayPKT());
  const [report, setReport] = useState<BookingReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    if (!supabase) return;
    if (endDate < startDate) {
      toast.error('End date must be on or after start date.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_booking_reports', {
        p_start_date: startDate,
        p_end_date: endDate,
      });

      if (error) throw error;
      setReport(data as BookingReportData);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExportCsv = () => {
    if (!report) return;
    const headers = [
      'Resource Name',
      'Resource Type',
      'Total Bookings',
      'Approved Bookings',
      'Approved Hours',
    ];
    const rows = report.by_resource.map((r) => [
      r.resource_name,
      r.resource_type,
      r.count,
      r.approved_count,
      r.approved_hours,
    ]);
    downloadCsv(`campus-reserve-report-${startDate}-to-${endDate}.csv`, headers, rows);
    toast.success('CSV report downloaded.');
  };

  const approvedCount =
    report?.by_status.find((s) => s.status === 'approved')?.count ?? 0;
  const pendingCount =
    report?.by_status.find((s) => s.status === 'pending')?.count ?? 0;
  const topRoom = report?.top_rooms?.[0] ?? null;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Usage &amp; Booking Reports
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Campus room utilization, approval trends, and role breakdown (Asia/Karachi PKT).
            </p>
          </div>
          <button
            type="button"
            disabled={!report || loading}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-900 disabled:opacity-50 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Date Range Filter */}
        <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label
              htmlFor="rep-start"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              From date (PKT)
            </label>
            <input
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label
              htmlFor="rep-end"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              To date (PKT)
            </label>
            <input
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setStartDate(getOffsetDatePKT(-6));
                setEndDate(getTodayPKT());
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Last 7 days
            </button>
            <button
              type="button"
              onClick={() => {
                setStartDate(getOffsetDatePKT(-29));
                setEndDate(getTodayPKT());
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Last 30 days
            </button>
          </div>
        </div>

        {loading || !report ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-6 w-6 animate-spin text-teal-800 dark:text-teal-400" />
          </div>
        ) : (
          <>
            {/* KPI Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Bookings
                </p>
                <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums dark:text-white">
                  {report.total_bookings}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Approved Reservations
                </p>
                <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {approvedCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Pending Review
                </p>
                <p className="mt-2 font-mono text-3xl font-semibold text-amber-600 tabular-nums dark:text-amber-400">
                  {pendingCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Most-Booked Room
                </p>
                <p className="mt-2 truncate font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {topRoom ? topRoom.resource_name : 'No data'}
                </p>
                {topRoom && (
                  <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                    {topRoom.count} bookings
                  </p>
                )}
              </div>
            </div>

            {/* Charts Row 1 */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Bookings Per Day
                </h2>
                <div className="mt-4 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={report.by_day}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                      <XAxis
                        dataKey="day"
                        tick={{ fontSize: 11 }}
                        tickFormatter={(val: string) => val.slice(5)}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="count"
                        name="Total Bookings"
                        stroke="#115e59"
                        fill="#14b8a6"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Bookings by Status
                </h2>
                <div className="mt-4 h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={report.by_status}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={78}
                      >
                        {report.by_status.map((entry) => (
                          <Cell key={entry.status} fill={STATUS_COLORS[entry.status]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {report.by_status.map((s) => (
                    <div key={s.status} className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 capitalize text-slate-600 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: STATUS_COLORS[s.status] }}
                        />
                        {s.status}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">{s.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Charts Row 2 */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Bookings by Resource
                </h2>
                <div className="mt-4 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.by_resource.slice(0, 8)}
                      layout="vertical"
                      margin={{ left: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="resource_name"
                        width={150}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip />
                      <Bar dataKey="count" name="Bookings" fill="#0f766e" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Bookings by User Role
                </h2>
                <div className="mt-4 h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.by_role.map((r) => ({
                        role: ROLE_LABELS[r.role],
                        count: r.count,
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                      <XAxis dataKey="role" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Bookings" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Top Rooms Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Top Utilized Rooms
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-3">Room</th>
                      <th className="px-6 py-3 text-right">Total Requests</th>
                      <th className="px-6 py-3 text-right">Approved</th>
                      <th className="px-6 py-3 text-right">Approved Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {report.by_resource.map((r) => (
                      <tr key={r.resource_id}>
                        <td className="px-6 py-3 font-medium text-slate-900 dark:text-white">
                          {r.resource_name}
                        </td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums">{r.count}</td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums">
                          {r.approved_count}
                        </td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums">
                          {r.approved_hours} h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
