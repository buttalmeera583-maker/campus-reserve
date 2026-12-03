import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AvailabilitySlot, Resource } from '../types';

export function useRealtimeAvailability() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [availabilitySlots, setAvailabilitySlots] = useState<AvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!supabase) return;
    try {
      const [resResult, availResult] = await Promise.all([
        supabase
          .from('resources')
          .select('id, name, type, capacity, location, description, is_active, created_at')
          .order('name', { ascending: true }),
        supabase
          .from('public_availability')
          .select('id, resource_id, start_time, end_time, status'),
      ]);

      if (resResult.error) throw resResult.error;
      if (availResult.error) throw availResult.error;

      setResources((resResult.data as Resource[]) ?? []);
      setAvailabilitySlots((availResult.data as AvailabilitySlot[]) ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load room availability.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();

    const client = supabase;
    if (!client) return;

    const channel = client
      .channel('campus-reserve-live-availability')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'availability_feed' },
        () => {
          fetchAll();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        () => {
          fetchAll();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'resources' },
        () => {
          fetchAll();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [fetchAll]);

  /**
   * Optimistically removes a cancelled/deleted booking slot locally so UI updates
   * instantaneously even before the Realtime event round-trip settles.
   */
  const removeSlotLocally = useCallback((bookingId: string) => {
    setAvailabilitySlots((prev) => prev.filter((slot) => slot.id !== bookingId));
  }, []);

  return {
    resources,
    availabilitySlots,
    loading,
    error,
    refresh: fetchAll,
    removeSlotLocally,
  };
}
