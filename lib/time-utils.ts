// Time utility functions for ClassFlow AI
import { TimetableEntry } from './timetable-data';

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12(time24: string): string {
  const [h, m] = time24.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime12(start)} – ${formatTime12(end)}`;
}

export function getCurrentTimeMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function getDayOfWeek(): number {
  return new Date().getDay();
}

export function getTodayClasses(timetable: TimetableEntry[], day?: number): TimetableEntry[] {
  const d = day ?? getDayOfWeek();
  return timetable
    .filter((e) => e.day === d && e.active)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

export function getCurrentClass(timetable: TimetableEntry[]): TimetableEntry | null {
  const now = getCurrentTimeMinutes();
  const todayClasses = getTodayClasses(timetable);
  return (
    todayClasses.find(
      (c) => timeToMinutes(c.startTime) <= now && now < timeToMinutes(c.endTime)
    ) ?? null
  );
}

export function getNextClass(timetable: TimetableEntry[]): TimetableEntry | null {
  const now = getCurrentTimeMinutes();
  const todayClasses = getTodayClasses(timetable);
  const upcoming = todayClasses.filter((c) => timeToMinutes(c.startTime) > now);
  if (upcoming.length > 0) return upcoming[0];

  // Look ahead to next day (up to 6 days)
  for (let i = 1; i <= 6; i++) {
    const nextDay = (getDayOfWeek() + i) % 7;
    const nextDayClasses = getTodayClasses(timetable, nextDay);
    if (nextDayClasses.length > 0) return nextDayClasses[0];
  }
  return null;
}

export function getMinutesUntilClass(entry: TimetableEntry): number {
  const now = getCurrentTimeMinutes();
  const start = timeToMinutes(entry.startTime);
  const day = getDayOfWeek();

  if (entry.day === day) {
    return start - now;
  }

  // Calculate minutes to next occurrence
  let daysAhead = (entry.day - day + 7) % 7;
  if (daysAhead === 0) daysAhead = 7;
  return daysAhead * 24 * 60 - now + start;
}

export function formatCountdown(minutes: number): string {
  if (minutes <= 0) return 'Now';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatCountdownDetailed(totalSeconds: number): { hours: number; minutes: number; seconds: number } {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours, minutes, seconds };
}

export function getSecondsUntilClass(entry: TimetableEntry): number {
  const now = new Date();
  const day = now.getDay();
  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const [sh, sm] = entry.startTime.split(':').map(Number);
  const startSeconds = sh * 3600 + sm * 60;

  if (entry.day === day) {
    return startSeconds - nowSeconds;
  }
  let daysAhead = (entry.day - day + 7) % 7;
  if (daysAhead === 0) daysAhead = 7;
  return daysAhead * 86400 - nowSeconds + startSeconds;
}

export function getClassProgress(entry: TimetableEntry): number {
  const now = getCurrentTimeMinutes();
  const start = timeToMinutes(entry.startTime);
  const end = timeToMinutes(entry.endTime);
  if (now < start) return 0;
  if (now >= end) return 100;
  return Math.round(((now - start) / (end - start)) * 100);
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 20) return 'Good evening';
  return 'Good night';
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatDateShort(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function isToday(date: Date): boolean {
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

export function isTomorrow(date: Date): boolean {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return (
    date.getDate() === tomorrow.getDate() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getFullYear() === tomorrow.getFullYear()
  );
}

export function getDaysUntil(date: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}
