import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CalendarPlus, ChevronLeft, ChevronRight, MapPin, Search, Users } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useRealtimeAvailability } from '../hooks/useRealtimeAvailability';
import { RESOURCE_TYPES, RESOURCE_TYPE_LABELS } from '../lib/formatters';
import { getTodayPKT, intervalsOverlap, pktToIsoString } from '../lib/timezone';
import type { ResourceType } from '../types';

const PAGE_SIZE = 9;

export default function ResourcesPage() {
  const { resources, availabilitySlots, loading, error } = useRealtimeAvailability();

  const [searchText, setSearchText] = useState('');
  const [selectedType, setSelectedType] = useState<ResourceType | 'all'>('all');
  const [minCapacity, setMinCapacity] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [page, setPage] = useState(1);

  const hasValidTimeSlot = useMemo(() => {
    if (!date || !startTime || !endTime) return false;
    return endTime > startTime;
  }, [date, startTime, endTime]);

  const timeRangeError = useMemo(() => {
    if (date && startTime && endTime && endTime <= startTime) {
      return 'End time must be after start time.';
    }
    return null;
  }, [date, startTime, endTime]);

  const slotRangeIso = useMemo(() => {
    if (!hasValidTimeSlot) return null;
    try {
      return {
        startIso: pktToIsoString(date, startTime),
        endIso: pktToIsoString(date, endTime),
      };
    } catch {
      return null;
    }
  }, [hasValidTimeSlot, date, startTime, endTime]);

  const bookedResourceIds = useMemo(() => {
    if (!slotRangeIso) return new Set<string>();
    const ids = new Set<string>();
    for (const slot of availabilitySlots) {
      if (intervalsOverlap(slotRangeIso.startIso, slotRangeIso.endIso, slot.start_time, slot.end_time)) {
        ids.add(slot.resource_id);
      }
    }
    return ids;
  }, [availabilitySlots, slotRangeIso]);

  const filteredResources = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const minCapNum = minCapacity ? Number(minCapacity) : 0;

    return resources.filter((res) => {
      if (!res.is_active) return false;
      if (selectedType !== 'all' && res.type !== selectedType) return false;
      if (minCapNum > 0 && res.capacity < minCapNum) return false;
      if (q) {
        const hay = `${res.name} ${res.location} ${res.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (slotRangeIso && onlyAvailable && bookedResourceIds.has(res.id)) {
        return false;
      }
      return true;
    });
  }, [
    resources,
    searchText,
    selectedType,
    minCapacity,
    slotRangeIso,
    onlyAvailable,
    bookedResourceIds,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredResources.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedResources = filteredResources.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const resetFilters = () => {
    setSearchText('');
    setSelectedType('all');
    setMinCapacity('');
    setDate('');
    setStartTime('');
    setEndTime('');
    setOnlyAvailable(false);
    setPage(1);
  };

  const buildBookLink = (resourceId: string) => {
    const params = new URLSearchParams({ resourceId });
    if (date) params.set('date', date);
    if (hasValidTimeSlot) {
      params.set('start', startTime);
      params.set('end', endTime);
    }
    return `/book?${params.toString()}`;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Browse Campus Resources
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Search rooms and labs. Choose a date and time (PKT) to check real-time availability.
            </p>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-900 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <CalendarPlus className="h-4 w-4" />
            <span>New Booking</span>
          </Link>
        </div>

        {/* Filter Bar */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="lg:col-span-2">
              <label
                htmlFor="res-search"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Search by name or block
              </label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="res-search"
                  type="text"
                  value={searchText}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Seminar Hall, Lab 1, Block B..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="res-type"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Room type
              </label>
              <select
                id="res-type"
                value={selectedType}
                onChange={(e) => {
                  setSelectedType(e.target.value as ResourceType | 'all');
                  setPage(1);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="all">All types</option>
                {RESOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {RESOURCE_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="res-capacity"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Min capacity
              </label>
              <input
                id="res-capacity"
                type="number"
                min={1}
                value={minCapacity}
                onChange={(e) => {
                  setMinCapacity(e.target.value);
                  setPage(1);
                }}
                placeholder="e.g. 30"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="res-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Check date (PKT)
              </label>
              <input
                id="res-date"
                type="date"
                min={getTodayPKT()}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setPage(1);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="res-start"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Start
                </label>
                <input
                  id="res-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => {
                    setStartTime(e.target.value);
                    setPage(1);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="res-end"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  End
                </label>
                <input
                  id="res-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    setPage(1);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-4">
              {slotRangeIso && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => {
                      setOnlyAvailable(e.target.checked);
                      setPage(1);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
                  />
                  <span>Hide rooms already booked for this time slot</span>
                </label>
              )}
              {timeRangeError && (
                <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {timeRangeError}
                </span>
              )}
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {filteredResources.length} {filteredResources.length === 1 ? 'room' : 'rooms'}
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="font-medium text-teal-800 hover:underline dark:text-teal-400"
              >
                Reset filters
              </button>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="h-5 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mt-3 h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="mt-6 h-12 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
              </div>
            ))}
          </div>
        ) : paginatedResources.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <Building2 className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
              No matching rooms found
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Try adjusting your search query, room type, capacity, or time range.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {paginatedResources.map((res) => {
                const isBookedForSlot = slotRangeIso ? bookedResourceIds.has(res.id) : false;

                return (
                  <article
                    key={res.id}
                    className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition-colors dark:bg-slate-900 ${
                      isBookedForSlot
                        ? 'border-rose-200 bg-rose-50/20 dark:border-rose-900/60'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-teal-800 dark:text-teal-400">
                            {RESOURCE_TYPE_LABELS[res.type]}
                          </p>
                          <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
                            {res.name}
                          </h2>
                        </div>
                        {slotRangeIso ? (
                          <span
                            className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
                              isBookedForSlot
                                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}
                          >
                            {isBookedForSlot ? 'Booked for slot' : 'Available'}
                          </span>
                        ) : (
                          <span className="shrink-0 font-mono text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
                            {res.capacity} seats
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span>{res.location}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Users className="h-3.5 w-3.5 shrink-0" />
                          <span>Capacity {res.capacity}</span>
                        </span>
                      </div>

                      {res.description && (
                        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                          {res.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                      <Link
                        to={buildBookLink(res.id)}
                        className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                          isBookedForSlot
                            ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                            : 'bg-teal-800 text-white hover:bg-teal-900 dark:bg-teal-600 dark:hover:bg-teal-500'
                        }`}
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>{isBookedForSlot ? 'View Day Schedule' : 'Book This Room'}</span>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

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
          </>
        )}
      </div>
    </AppLayout>
  );
}
