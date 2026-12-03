import { CalendarClock } from 'lucide-react';
import {
  formatDatePKT,
  formatTimePKT,
  getMinutesInDayPKT,
  intervalsOverlap,
  isoToPktDate,
  pktToIsoString,
} from '../lib/timezone';
import type { AvailabilitySlot } from '../types';

interface RoomDayTimelineProps {
  resourceName: string;
  date: string;
  slots: AvailabilitySlot[];
  selectedStartTime?: string;
  selectedEndTime?: string;
  excludeBookingId?: string;
}

const TIMELINE_START_HOUR = 7; // 07:00 PKT
const TIMELINE_END_HOUR = 21; // 21:00 PKT
const TIMELINE_TOTAL_MINUTES = (TIMELINE_END_HOUR - TIMELINE_START_HOUR) * 60;

export function RoomDayTimeline({
  resourceName,
  date,
  slots,
  selectedStartTime,
  selectedEndTime,
  excludeBookingId,
}: RoomDayTimelineProps) {
  // Filter active slots that intersect with the selected PKT date
  const dayStartIso = pktToIsoString(date, '00:00');
  const dayEndIso = pktToIsoString(date, '23:59');

  const daySlots = slots
    .filter((slot) => {
      if (excludeBookingId && slot.id === excludeBookingId) return false;
      return intervalsOverlap(slot.start_time, slot.end_time, dayStartIso, dayEndIso);
    })
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

  const hours = Array.from(
    { length: TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1 },
    (_, i) => TIMELINE_START_HOUR + i
  );

  // Compute selected slot preview on timeline if valid
  let selectionBar: { leftPct: number; widthPct: number; hasConflict: boolean } | null = null;
  if (selectedStartTime && selectedEndTime && selectedEndTime > selectedStartTime) {
    try {
      const selStartIso = pktToIsoString(date, selectedStartTime);
      const selEndIso = pktToIsoString(date, selectedEndTime);
      const startMin = Math.max(
        0,
        getMinutesInDayPKT(selStartIso) - TIMELINE_START_HOUR * 60
      );
      const endMin = Math.min(
        TIMELINE_TOTAL_MINUTES,
        getMinutesInDayPKT(selEndIso) - TIMELINE_START_HOUR * 60
      );

      if (endMin > startMin) {
        const hasConflict = daySlots.some((s) =>
          intervalsOverlap(selStartIso, selEndIso, s.start_time, s.end_time)
        );
        selectionBar = {
          leftPct: (startMin / TIMELINE_TOTAL_MINUTES) * 100,
          widthPct: ((endMin - startMin) / TIMELINE_TOTAL_MINUTES) * 100,
          hasConflict,
        };
      }
    } catch {
      selectionBar = null;
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-teal-800 dark:text-teal-400" />
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Day Schedule · {resourceName}
          </h3>
        </div>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {formatDatePKT(dayStartIso)} (PKT)
        </span>
      </div>

      {/* Visual Horizontal Day Bar (07:00 – 21:00 PKT) */}
      <div className="mt-4">
        <div className="relative h-10 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
          {/* Hour grid lines */}
          {hours.slice(1, -1).map((hour) => {
            const left = (((hour - TIMELINE_START_HOUR) * 60) / TIMELINE_TOTAL_MINUTES) * 100;
            return (
              <div
                key={hour}
                style={{ left: `${left}%` }}
                className="absolute inset-y-0 w-px bg-slate-200/70 dark:bg-slate-800/80"
              />
            );
          })}

          {/* Existing booked slots */}
          {daySlots.map((slot) => {
            const slotStartDate = isoToPktDate(slot.start_time);
            const slotEndDate = isoToPktDate(slot.end_time);
            const rawStartMin =
              slotStartDate < date ? 0 : getMinutesInDayPKT(slot.start_time) - TIMELINE_START_HOUR * 60;
            const rawEndMin =
              slotEndDate > date
                ? TIMELINE_TOTAL_MINUTES
                : getMinutesInDayPKT(slot.end_time) - TIMELINE_START_HOUR * 60;
            const startMin = Math.max(0, Math.min(TIMELINE_TOTAL_MINUTES, rawStartMin));
            const endMin = Math.max(startMin, Math.min(TIMELINE_TOTAL_MINUTES, rawEndMin));
            if (endMin <= startMin) return null;

            const leftPct = (startMin / TIMELINE_TOTAL_MINUTES) * 100;
            const widthPct = ((endMin - startMin) / TIMELINE_TOTAL_MINUTES) * 100;

            return (
              <div
                key={slot.id}
                title={`Reserved ${formatTimePKT(slot.start_time)} – ${formatTimePKT(slot.end_time)} PKT (${slot.status})`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className={`absolute inset-y-1 rounded-sm ${
                  slot.status === 'approved'
                    ? 'bg-emerald-600/85 dark:bg-emerald-500/80'
                    : 'bg-amber-500/85 dark:bg-amber-400/80'
                }`}
              />
            );
          })}

          {/* Selected time range preview */}
          {selectionBar && (
            <div
              style={{ left: `${selectionBar.leftPct}%`, width: `${selectionBar.widthPct}%` }}
              className={`absolute inset-y-0.5 rounded-sm border-2 ${
                selectionBar.hasConflict
                  ? 'border-rose-600 bg-rose-500/30'
                  : 'border-teal-700 bg-teal-600/25 dark:border-teal-300'
              }`}
            />
          )}
        </div>

        {/* Hour axis labels */}
        <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
          <span>07:00</span>
          <span>10:00</span>
          <span>13:00</span>
          <span>16:00</span>
          <span>19:00</span>
          <span>21:00</span>
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
            Approved
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
            Pending
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-teal-700 bg-teal-600/25" />
            Your Selection
          </span>
        </div>
      </div>

      {/* Booked Slot List */}
      <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
        {daySlots.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No bookings scheduled on this date. All daytime hours are open.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Booked slots on {formatDatePKT(dayStartIso)}:
            </p>
            <div className="flex flex-wrap gap-2">
              {daySlots.map((slot) => (
                <div
                  key={slot.id}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>
                    {formatTimePKT(slot.start_time)} – {formatTimePKT(slot.end_time)}
                  </span>
                  <span className="text-[11px] font-sans capitalize text-slate-500 dark:text-slate-400">
                    ({slot.status})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
