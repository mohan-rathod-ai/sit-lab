/**
 * ClassFlow AI — useLiveTimetable React Hook
 *
 * Subscribes to Supabase Realtime for live timetable updates.
 * Gracefully falls back to static data when Supabase is unavailable.
 *
 * Usage:
 *   const { slots, effectiveToday, isLoading, updateNotification } = useLiveTimetable(sectionId);
 */

'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from './supabase';
import {
  getSectionSlots,
  getEffectiveTimetableForDate,
  getRecentNotifications,
  SharedTimetableSlot,
  EffectiveSlot,
  TimetableNotification,
  DEFAULT_SECTION_ID,
  getUserRole,
  UserRole,
} from './supabase-timetable';
import { DEFAULT_TIMETABLE, SUBJECTS } from './timetable-data';

// ─── Static Fallback (offline mode) ──────────────────────────────────────────

function buildOfflineSlotsFromStaticData(): SharedTimetableSlot[] {
  return DEFAULT_TIMETABLE
    .filter(e => SUBJECTS[e.subjectId]?.faculty !== 'TBA')
    .map((e, i) => {
      const subject = SUBJECTS[e.subjectId];
      return {
        id: i + 1,
        section_id: DEFAULT_SECTION_ID,
        day_of_week: e.day as number,
        start_time: e.startTime,
        end_time: e.endTime,
        subject_name: subject?.name ?? e.subjectId,
        subject_code: subject?.code,
        faculty_name: subject?.faculty,
        room: (e as { room?: string }).room ?? subject?.room,
        slot_type: (e.type === 'Lab' ? 'LAB' : 'CLASS') as SharedTimetableSlot['slot_type'],
        is_active: e.active,
        source_type: 'OFFICIAL_DOCUMENT' as const,
        lab_group: (e as { group?: string }).group && (e as { group?: string }).group !== 'Both' ? (e as { group?: string }).group ?? undefined : undefined,
        notes: (e as { notes?: string }).notes ?? undefined,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        created_by: 'system',
      };
    });
}

function buildOfflineEffectiveSlots(date: string): EffectiveSlot[] {
  const dayOfWeek = new Date(date + 'T00:00:00').getDay();
  const offlineSlots = buildOfflineSlotsFromStaticData().filter(s => s.day_of_week === dayOfWeek);
  return offlineSlots.map(s => ({
    id: `regular-${s.id}`,
    slot_id: s.id,
    type: 'REGULAR' as const,
    day_of_week: s.day_of_week,
    start_time: s.start_time,
    end_time: s.end_time,
    subject_name: s.subject_name,
    subject_code: s.subject_code,
    faculty_name: s.faculty_name,
    room: s.room,
    slot_type: s.slot_type,
    source_type: s.source_type,
    is_cancelled: false,
    notes: s.notes ?? undefined,
  }));
}

// ─── IST date helper ─────────────────────────────────────────────────────────

function getISTDate(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + (5.5 * 60 * 60 * 1000) + (now.getTimezoneOffset() * 60000));
  return ist.toISOString().split('T')[0];
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export interface LiveTimetableState {
  // All recurring weekly slots for the section
  slots: SharedTimetableSlot[];
  // Effective schedule for today (recurring + overrides + extras)
  effectiveToday: EffectiveSlot[];
  // Recent notifications
  notifications: TimetableNotification[];
  // Toast message (latest realtime update)
  updateNotification: string | null;
  // Loading state
  isLoading: boolean;
  // Whether we're using offline/static data
  isOffline: boolean;
  // Current user role
  userRole: UserRole;
  // Today's date string
  today: string;
  // Force refresh function
  refresh: () => void;
}

export function useLiveTimetable(
  sectionId: string = DEFAULT_SECTION_ID,
  userId?: string,
): LiveTimetableState {
  const [slots, setSlots] = useState<SharedTimetableSlot[]>([]);
  const [effectiveToday, setEffectiveToday] = useState<EffectiveSlot[]>([]);
  const [notifications, setNotifications] = useState<TimetableNotification[]>([]);
  const [updateNotification, setUpdateNotification] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>('STUDENT');
  const today = getISTDate();
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const notifTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showUpdateToast = useCallback((message: string) => {
    setUpdateNotification(message);
    if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
    notifTimerRef.current = setTimeout(() => setUpdateNotification(null), 5000);
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Load recurring slots from Supabase
      const fetchedSlots = await getSectionSlots(sectionId);
      if (fetchedSlots.length === 0) {
        // Supabase empty or unavailable — try IndexedDB cache first
        const { getCachedSlots } = await import('./offline-db');
        const cachedSlots = await getCachedSlots(sectionId);
        if (cachedSlots.length > 0) {
          setSlots(cachedSlots);
          const dayOfWeek = new Date(today + 'T00:00:00').getDay();
          setEffectiveToday(cachedSlots
            .filter(s => s.day_of_week === dayOfWeek)
            .map(s => ({
              id: `regular-${s.id}`,
              slot_id: s.id,
              type: 'REGULAR' as const,
              day_of_week: s.day_of_week,
              start_time: s.start_time,
              end_time: s.end_time,
              subject_name: s.subject_name,
              subject_code: s.subject_code,
              faculty_name: s.faculty_name,
              room: s.room,
              slot_type: s.slot_type,
              source_type: s.source_type,
              is_cancelled: false,
              notes: s.notes ?? undefined,
            }))
          );
        } else {
          // Final fallback — static timetable-data.ts
          setSlots(buildOfflineSlotsFromStaticData());
          setEffectiveToday(buildOfflineEffectiveSlots(today));
        }
        setIsOffline(true);
        setIsLoading(false);
        return;
      }

      // Success — update state and persist to IndexedDB cache
      setSlots(fetchedSlots);
      setIsOffline(false);

      // Cache to IndexedDB for offline use
      const { cacheSlots } = await import('./offline-db');
      cacheSlots(fetchedSlots).catch(() => {}); // Fire and forget

      // Load effective schedule for today
      const effective = await getEffectiveTimetableForDate(sectionId, today);
      setEffectiveToday(effective);

      // Load recent notifications
      const notifs = await getRecentNotifications(sectionId, 5);
      setNotifications(notifs);
    } catch {
      // Network error — try IndexedDB cache
      try {
        const { getCachedSlots } = await import('./offline-db');
        const cachedSlots = await getCachedSlots(sectionId);
        if (cachedSlots.length > 0) {
          setSlots(cachedSlots);
          const dayOfWeek = new Date(today + 'T00:00:00').getDay();
          setEffectiveToday(cachedSlots
            .filter(s => s.day_of_week === dayOfWeek)
            .map(s => ({
              id: `regular-${s.id}`, slot_id: s.id, type: 'REGULAR' as const,
              day_of_week: s.day_of_week, start_time: s.start_time, end_time: s.end_time,
              subject_name: s.subject_name, subject_code: s.subject_code,
              faculty_name: s.faculty_name, room: s.room, slot_type: s.slot_type,
              source_type: s.source_type, is_cancelled: false, notes: s.notes ?? undefined,
            }))
          );
        } else {
          setSlots(buildOfflineSlotsFromStaticData());
          setEffectiveToday(buildOfflineEffectiveSlots(today));
        }
      } catch {
        setSlots(buildOfflineSlotsFromStaticData());
        setEffectiveToday(buildOfflineEffectiveSlots(today));
      }
      setIsOffline(true);
    } finally {
      setIsLoading(false);
    }
  }, [sectionId, today]);

  // Load user role
  useEffect(() => {
    if (userId) {
      getUserRole(userId, sectionId).then(setUserRole);
    }
  }, [userId, sectionId]);

  // Initial data load
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime subscription
  useEffect(() => {
    if (isOffline) return; // Skip realtime when offline

    // Clean up previous channel
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    // Subscribe to changes for this section
    const channel = supabase
      .channel(`timetable-${sectionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shared_timetable_slots',
          filter: `section_id=eq.${sectionId}`,
        },
        () => {
          loadData();
          showUpdateToast('📅 Timetable Updated');
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'timetable_overrides',
          filter: `section_id=eq.${sectionId}`,
        },
        (payload) => {
          loadData();
          const newData = payload.new as Partial<{ override_date: string; subject_name: string }>;
          if (newData?.override_date === today) {
            showUpdateToast(`📅 Today's class has been updated`);
          } else {
            showUpdateToast(`📅 Timetable override added`);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'extra_classes',
          filter: `section_id=eq.${sectionId}`,
        },
        (payload) => {
          const newClass = payload.new as Partial<{ date: string; subject_name: string }>;
          if (newClass?.date === today) {
            loadData();
            showUpdateToast(`⭐ Extra class added: ${newClass.subject_name ?? ''}`);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'timetable_notifications',
          filter: `section_id=eq.${sectionId}`,
        },
        (payload) => {
          const notif = payload.new as TimetableNotification;
          setNotifications(prev => [notif, ...prev].slice(0, 5));
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sectionId, isOffline, loadData, showUpdateToast, today]);

  return {
    slots,
    effectiveToday,
    notifications,
    updateNotification,
    isLoading,
    isOffline,
    userRole,
    today,
    refresh: loadData,
  };
}

/**
 * useSectionSlotsByDay — Memoized view of slots grouped by day of week.
 */
export function useSlotsByDay(slots: SharedTimetableSlot[]): Record<number, SharedTimetableSlot[]> {
  const result: Record<number, SharedTimetableSlot[]> = {};
  for (const slot of slots) {
    if (!result[slot.day_of_week]) result[slot.day_of_week] = [];
    result[slot.day_of_week].push(slot);
  }
  for (const day of Object.keys(result)) {
    result[Number(day)].sort((a, b) => a.start_time.localeCompare(b.start_time));
  }
  return result;
}
