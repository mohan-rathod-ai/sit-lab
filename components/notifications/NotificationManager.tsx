'use client';
/**
 * ClassFlow AI — Smart Class Notification Manager
 * - Requests notification permission via a dismissable home card
 * - Schedules browser notifications 15 min before each class (IST-aware)
 * - Deduplicates: will not re-schedule if already done for that class today
 * - Does NOT fire on Sunday (day 0)
 */

import { useEffect, useCallback, useRef } from 'react';
import { useApp } from '@/lib/app-context';

// IST helpers
function getISTNow(): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 5.5 * 60 * 60 * 1000);
}

function getISTDayOfWeek(): number {
  return getISTNow().getDay();
}

function getISTTimeMinutes(): number {
  const ist = getISTNow();
  return ist.getHours() * 60 + ist.getMinutes();
}

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

// Key for dedup: one notification per class-id per day
function notifKey(classId: string, date: string) {
  return `classflow-notif-${classId}-${date}`;
}

function getISTDateStr(): string {
  const ist = getISTNow();
  return ist.toISOString().split('T')[0];
}

const SUBJECT_EMOJIS: Record<string, string> = {
  COA: '🖥️', OS: '⚙️', Java: '☕', SP: '📊', DS: '🌳',
  USP: '🐧', DipMAT: '📐', CppLab: '⌨️', DSLab: '🧪',
  JavaLab: '🧪', COALab: '🔬', USPLab: '🔬',
};

export function useNotificationScheduler() {
  const { data } = useApp();
  const scheduledRef = useRef<Set<string>>(new Set());

  const scheduleReminders = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const todayDay = getISTDayOfWeek();
    // No classes on Sunday
    if (todayDay === 0) return;

    const nowMin = getISTTimeMinutes();
    const dateStr = getISTDateStr();
    const reminderBefore = data.settings.classReminderMinutes ?? 15;

    const todayClasses = data.timetable.filter(
      (e) => e.day === todayDay && e.active
    );

    for (const cls of todayClasses) {
      const startMin = timeToMinutes(cls.startTime);
      const fireMin = startMin - reminderBefore;

      // Already past?
      if (fireMin <= nowMin) continue;

      const key = notifKey(cls.id, dateStr);
      if (scheduledRef.current.has(key)) continue;
      scheduledRef.current.add(key);

      // If localStorage says we already sent this one, skip
      if (typeof window !== 'undefined') {
        try {
          if (window.localStorage.getItem(key) === 'sent') continue;
        } catch {}
      }

      const delayMs = (fireMin - nowMin) * 60 * 1000;
      const emoji = SUBJECT_EMOJIS[cls.subjectId] ?? '📚';
      const overrides = data.settings.subjectOverrides?.[cls.subjectId];
      const subName = overrides?.shortName ?? cls.subjectId;
      const room = overrides?.room ?? cls.room ?? 'See timetable';

      setTimeout(() => {
        try {
          const n = new Notification(`${emoji} ${subName} in ${reminderBefore} min`, {
            body: `📍 ${room}  ·  Starts at ${cls.startTime.replace(/^0/, '')}`,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag: key,
            requireInteraction: false,
            silent: false,
          });
          n.onclick = () => {
            window.focus();
            n.close();
          };
          if (typeof window !== 'undefined') {
            try { window.localStorage.setItem(key, 'sent'); } catch {}
          }
        } catch {}
      }, delayMs);
    }
  }, [data.timetable, data.settings]);

  useEffect(() => {
    scheduleReminders();
    // Re-schedule on a fresh minute boundary
    const msUntilNextMinute = (60 - new Date().getSeconds()) * 1000;
    let intervalId: ReturnType<typeof setInterval>;
    const timeout = setTimeout(() => {
      scheduleReminders();
      intervalId = setInterval(scheduleReminders, 60 * 1000);
    }, msUntilNextMinute);
    return () => {
      clearTimeout(timeout);
      clearInterval(intervalId);
    };
  }, [scheduleReminders]);
}

/**
 * Lightweight component that simply runs the scheduler hook.
 * Drop it anywhere inside AppProvider.
 */
export default function NotificationManager() {
  useNotificationScheduler();
  return null;
}
