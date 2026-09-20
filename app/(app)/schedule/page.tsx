'use client';
/**
 * ClassFlow AI — Collaborative Live Timetable
 *
 * Features:
 * - Live Supabase Realtime sync (all students see changes instantly)
 * - Role-based editing (STUDENT / CLASS_REP / FACULTY / DEPT_ADMIN / SUPER_ADMIN)
 * - Edit, Cancel, Extra Class, Suggest Change
 * - Conflict detection (faculty / room / section)
 * - Offline fallback to static timetable-data.ts
 * - Realtime toast notifications
 * - Change history & pending requests (admin)
 * - One shared timetable per section — NEVER per student
 */
import { useState, useMemo, useCallback, useEffect } from 'react';
import {
  MapPin, User2, Clock, Calendar, Download, ExternalLink,
  Users, Plus, RefreshCw, Shield, Wifi, WifiOff, History, ClipboardList, Loader2,
} from 'lucide-react';
import Link from 'next/link';
import { useApp } from '@/lib/app-context';
import { DAY_SHORT } from '@/lib/timetable-data';
import { getTodayClasses, formatTimeRange, getDayOfWeek } from '@/lib/time-utils';
import { ACADEMIC_CALENDAR_2026_27, EVENT_TYPE_CONFIG, daysUntil } from '@/lib/academic-calendar';
import { useLiveTimetable } from '@/lib/useLiveTimetable';
import { canEdit, DEFAULT_SECTION_ID, EffectiveSlot, SharedTimetableSlot } from '@/lib/supabase-timetable';
import TimetableSlotCard from '@/components/timetable/TimetableSlotCard';
import AddExtraClassModal from '@/components/timetable/AddExtraClassModal';
import LiveUpdateToast from '@/components/timetable/LiveUpdateToast';
import { COLLEGE_INFO } from '@/lib/timetable-data';

const WORKING_DAYS = [1, 2, 3, 4, 5, 6]; // Mon-Sat (no Sunday)

// ─── IST helpers ──────────────────────────────────────────────────────────────

function getISTDate(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + (5.5 * 60 * 60 * 1000) + (now.getTimezoneOffset() * 60000));
  return ist.toISOString().split('T')[0];
}

function getISTTimeMinutes(): number {
  const now = new Date();
  const ist = new Date(now.getTime() + (5.5 * 60 * 60 * 1000) + (now.getTimezoneOffset() * 60000));
  return ist.getHours() * 60 + ist.getMinutes();
}

function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function gcalUrl(title: string, startDate: string, endDate?: string, description?: string): string {
  const fmt = (d: string) => d.replace(/-/g, '');
  const start = fmt(startDate);
  const end = endDate ? fmt(endDate) : fmt(startDate);
  const params = new URLSearchParams({
    action: 'TEMPLATE', text: title,
    dates: `${start}/${end}`,
    details: description || title,
    location: 'SIT Tumakuru',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function generateICS(events: typeof ACADEMIC_CALENDAR_2026_27): string {
  const fmt = (d: string) => d.replace(/-/g, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0',
    'PRODID:-//ClassFlow AI//SIT Academic Calendar//EN',
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:SIT Academic Calendar 2026-27',
  ];
  events.forEach(e => {
    lines.push(
      'BEGIN:VEVENT',
      `DTSTART;VALUE=DATE:${fmt(e.startDate)}`,
      `DTEND;VALUE=DATE:${fmt(e.endDate ?? e.startDate)}`,
      `SUMMARY:${e.title}`,
      `DESCRIPTION:${e.description || ''}`,
      'LOCATION:SIT Tumakuru',
      `UID:${e.id}@classflow-sit`,
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

// ─── Role badge ───────────────────────────────────────────────────────────────

const ROLE_CONFIG: Record<string, { label: string; color: string; emoji: string }> = {
  STUDENT:     { label: 'Student',     color: '#6B7280', emoji: '🎓' },
  CLASS_REP:   { label: 'Class Rep',   color: '#3B82F6', emoji: '⭐' },
  FACULTY:     { label: 'Faculty',     color: '#10B981', emoji: '👤' },
  DEPT_ADMIN:  { label: 'Dept Admin',  color: '#7C3AED', emoji: '🛡️' },
  SUPER_ADMIN: { label: 'Super Admin', color: '#EF4444', emoji: '👑' },
};

function RoleBadge({ role }: { role: string }) {
  const cfg = ROLE_CONFIG[role] ?? ROLE_CONFIG.STUDENT;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 10px', borderRadius: 20,
      background: cfg.color + '18', color: cfg.color,
      fontSize: 11, fontWeight: 700, border: `1px solid ${cfg.color}30`,
    }}>
      {cfg.emoji} {cfg.label}
    </span>
  );
}

// ─── Day date string for display ─────────────────────────────────────────────

function getDateForDay(targetDay: number): string {
  const today = new Date();
  const todayDay = today.getDay();
  const diff = targetDay - todayDay;
  const d = new Date(today);
  d.setDate(d.getDate() + diff);
  return d.toISOString().split('T')[0];
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SchedulePage() {
  const { data } = useApp();
  const todayIST = getISTDate();
  const todayDayOfWeek = getDayOfWeek();
  // On Sunday (0), default to Monday to avoid confusion
  const defaultDay = WORKING_DAYS.includes(todayDayOfWeek) ? todayDayOfWeek : 1;
  const isTodaySunday = todayDayOfWeek === 0;

  const [selectedDay, setSelectedDay] = useState<number>(defaultDay);
  const [view, setView] = useState<'timetable' | 'events'>('timetable');
  const [showExtraModal, setShowExtraModal] = useState(false);

  // User identity from profile settings (USN as user ID)
  const userId = data.settings.name?.replace(/\s+/g, '-').toLowerCase() ?? 'anonymous';
  const sectionId = DEFAULT_SECTION_ID;

  // Live timetable hook
  const {
    slots,
    effectiveToday,
    updateNotification,
    isLoading,
    isOffline,
    userRole,
    refresh,
  } = useLiveTimetable(sectionId, userId);

  // Get effective schedule for selected day
  const [selectedDaySlots, setSelectedDaySlots] = useState<EffectiveSlot[]>([]);
  const [loadingDay, setLoadingDay] = useState(false);

  useEffect(() => {
    if (selectedDay === todayDayOfWeek) {
      setSelectedDaySlots(effectiveToday);
      return;
    }
    setLoadingDay(true);
    const dateForDay = getDateForDay(selectedDay);
    import('@/lib/supabase-timetable').then(async ({ getEffectiveTimetableForDate }) => {
      try {
        const effective = await getEffectiveTimetableForDate(sectionId, dateForDay);
        if (effective.length > 0) {
          setSelectedDaySlots(effective);
        } else {
          // offline fallback
          const daySlots = slots.filter(s => s.day_of_week === selectedDay);
          setSelectedDaySlots(daySlots.map(s => ({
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
          })));
        }
      } catch {
        const daySlots = slots.filter(s => s.day_of_week === selectedDay);
        setSelectedDaySlots(daySlots.map(s => ({
          id: `regular-${s.id}`, slot_id: s.id, type: 'REGULAR' as const,
          day_of_week: s.day_of_week, start_time: s.start_time, end_time: s.end_time,
          subject_name: s.subject_name, subject_code: s.subject_code, faculty_name: s.faculty_name,
          room: s.room, slot_type: s.slot_type, source_type: s.source_type, is_cancelled: false,
        })));
      }
      setLoadingDay(false);
    });
  }, [selectedDay, effectiveToday, todayDayOfWeek, slots, sectionId]);

  // Get raw DB slot for a given effective slot (for editing)
  const getRawSlot = useCallback((effectiveSlot: EffectiveSlot): SharedTimetableSlot | undefined => {
    if (!effectiveSlot.slot_id) return undefined;
    return slots.find(s => s.id === effectiveSlot.slot_id);
  }, [slots]);

  // Current time minutes for NOW detection
  const currentTimeMinutes = getISTTimeMinutes();
  const isSelectedDayToday = selectedDay === todayDayOfWeek;

  // Stats for selected day
  const stats = useMemo(() => ({
    classes: selectedDaySlots.filter(s => s.slot_type === 'CLASS' && !s.is_cancelled).length,
    labs: selectedDaySlots.filter(s => s.slot_type === 'LAB' && !s.is_cancelled).length,
    extra: selectedDaySlots.filter(s => s.type === 'EXTRA').length,
    cancelled: selectedDaySlots.filter(s => s.is_cancelled).length,
  }), [selectedDaySlots]);

  const upcomingEvents = useMemo(() => {
    return ACADEMIC_CALENDAR_2026_27
      .map(e => ({ ...e, days: daysUntil(e.startDate) }))
      .filter(e => e.days >= -7)
      .sort((a, b) => a.days - b.days);
  }, []);

  const downloadICS = () => {
    const ics = generateICS(ACADEMIC_CALENDAR_2026_27);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'SIT-Academic-Calendar-2026-27.ics'; a.click();
  };

  return (
    <div className="screen">
      {/* Live Update Toast */}
      <LiveUpdateToast message={updateNotification} />

      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              Schedule
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
              {COLLEGE_INFO.semester} · Section {COLLEGE_INFO.section} · {COLLEGE_INFO.shortName}
              {isTodaySunday && <span style={{ marginLeft: 8, color: '#F59E0B', fontWeight: 700 }}>· Sunday — No Classes</span>}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <RoleBadge role={userRole} />
            {/* Offline/Online indicator */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 4,
              fontSize: 10, fontWeight: 700,
              color: isOffline ? '#F59E0B' : '#10B981',
            }}>
              {isOffline ? <WifiOff size={12} /> : <Wifi size={12} />}
              {isOffline ? 'Offline' : 'Live'}
            </div>
          </div>
        </div>

        {/* Admin action bar */}
        {canEdit(userRole) && (
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button
              onClick={() => setShowExtraModal(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '9px 14px', borderRadius: 'var(--radius-pill)',
                background: '#F59E0B20', border: '1.5px solid #F59E0B40',
                color: '#D97706', fontSize: 12, fontWeight: 700, cursor: 'pointer',
              }}
            >
              <Plus size={13} /> Add Extra Class
            </button>
            <Link href="/schedule/history" style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '9px 14px', borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-surface)', border: '1.5px solid var(--border)',
              color: 'var(--text-secondary)', fontSize: 12, fontWeight: 700,
              textDecoration: 'none',
            }}>
              <History size={13} /> History
            </Link>
            <Link href="/schedule/requests" style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '9px 14px', borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-surface)', border: '1.5px solid var(--border)',
              color: 'var(--text-secondary)', fontSize: 12, fontWeight: 700,
              textDecoration: 'none',
            }}>
              <ClipboardList size={13} /> Requests
            </Link>
          </div>
        )}
      </div>

      {/* View toggle */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <button onClick={() => setView('timetable')} style={{
          flex: 1, padding: '11px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 700, cursor: 'pointer',
          border: `1.5px solid ${view === 'timetable' ? 'var(--accent)' : 'var(--border)'}`,
          background: view === 'timetable' ? 'var(--accent)' : 'var(--bg-surface)',
          color: view === 'timetable' ? 'white' : 'var(--text-secondary)',
        }}>📚 Timetable</button>
        <button onClick={() => setView('events')} style={{
          flex: 1, padding: '11px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 700, cursor: 'pointer',
          border: `1.5px solid ${view === 'events' ? 'var(--accent)' : 'var(--border)'}`,
          background: view === 'events' ? 'var(--accent)' : 'var(--bg-surface)',
          color: view === 'events' ? 'white' : 'var(--text-secondary)',
        }}>📅 Events</button>
        <Link href="/faculty" style={{
          flex: 1, padding: '11px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 700, cursor: 'pointer',
          border: '1.5px solid var(--border)', background: 'var(--bg-surface)', color: 'var(--text-secondary)',
          textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
        }}>
          <Users size={14} /> Faculty
        </Link>
      </div>

      {/* ── Timetable View ─────────────────────────────────────────────────────── */}
      {view === 'timetable' && (
        <>
          {/* Source banner */}
          {isOffline && (
            <div className="animate-fade-up" style={{
              padding: '10px 14px', background: '#FEF3C720',
              border: '1px solid #F59E0B40', borderRadius: 'var(--radius-sm)',
              fontSize: 11, color: '#D97706', marginBottom: 14,
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <WifiOff size={12} />
              Using offline timetable data. Connect to sync the shared live schedule.
            </div>
          )}

          {/* Day selector */}
          <div className="animate-fade-up" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, marginBottom: 20, scrollbarWidth: 'none' }}>
            {WORKING_DAYS.map((day) => {
              const isActive = day === selectedDay;
              const isToday = day === todayDayOfWeek;
              const dayCount = slots.filter(s => s.day_of_week === day).length;
              return (
                <button key={day} onClick={() => setSelectedDay(day)}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                    padding: '10px 16px', borderRadius: 'var(--radius-md)',
                    background: isActive ? 'var(--accent)' : 'var(--bg-surface)',
                    border: `1px solid ${isActive ? 'var(--accent)' : isToday ? 'var(--accent)' : 'var(--border)'}`,
                    color: isActive ? 'white' : isToday ? 'var(--accent)' : 'var(--text-secondary)',
                    cursor: 'pointer', flexShrink: 0,
                    transition: 'all 0.2s cubic-bezier(0.34,1.56,0.64,1)',
                    boxShadow: isActive ? '0 4px 12px rgba(var(--accent-rgb),0.3)' : 'none',
                  }}>
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.04em' }}>{DAY_SHORT[day]}</span>
                  <span style={{
                    width: 20, height: 20, borderRadius: '50%',
                    background: isActive ? 'rgba(255,255,255,0.25)' : 'var(--bg-base)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700,
                  }}>{dayCount}</span>
                </button>
              );
            })}
          </div>

          {/* Loading spinner */}
          {(isLoading || loadingDay) && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '32px', gap: 10, color: 'var(--text-tertiary)' }}>
              <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} />
              <span style={{ fontSize: 13 }}>Loading schedule…</span>
            </div>
          )}

          {/* Empty state */}
          {!isLoading && !loadingDay && selectedDaySlots.length === 0 && (
            <div className="animate-fade-up" style={{
              textAlign: 'center', padding: '48px 24px',
              background: 'linear-gradient(145deg, rgba(var(--accent-rgb),0.06), rgba(168,85,247,0.04))',
              borderRadius: 'var(--radius-xl)', border: '1px solid rgba(var(--accent-rgb),0.1)',
            }}>
              <div style={{ fontSize: 56, marginBottom: 16, animation: 'float-big 3s ease-in-out infinite' }}>🎉</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>Free day!</div>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16, lineHeight: 1.6 }}>
                {isTodaySunday && selectedDay === 1
                  ? 'Sunday is your rest day. Showing Monday\'s schedule above.'
                  : 'No classes scheduled — perfect for self-study! 📚'}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, fontSize: 28, marginBottom: 16 }}>
                {['😎','🏃','☕','📚','🎮'].map((s,i) => (
                  <span key={i} style={{ animation: `float-gentle ${2+i*0.4}s ${i*0.15}s ease-in-out infinite` }}>{s}</span>
                ))}
              </div>
              {canEdit(userRole) && (
                <button onClick={() => setShowExtraModal(true)} style={{ marginTop: 8, padding: '12px 24px', borderRadius: 'var(--radius-md)', background: '#F59E0B', color: 'white', border: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: '0 4px 12px rgba(245,158,11,0.35)' }}>
                  ⭐ Add Extra Class
                </button>
              )}
            </div>
          )}

          {/* Slots */}
          {!isLoading && !loadingDay && selectedDaySlots.length > 0 && (
            <>
              {/* Section header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][selectedDay]}'s Schedule
                </div>
                <button onClick={refresh} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 20, background: 'var(--bg-surface)', border: '1px solid var(--border)', cursor: 'pointer', fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)' }}>
                  <RefreshCw size={11} /> Refresh
                </button>
              </div>

              <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {selectedDaySlots.map(slot => {
                  const rawSlot = getRawSlot(slot);
                  const slotStart = toMinutes(slot.start_time);
                  const slotEnd = toMinutes(slot.end_time);
                  const isCurrent = isSelectedDayToday &&
                    currentTimeMinutes >= slotStart && currentTimeMinutes < slotEnd;

                  return (
                    <TimetableSlotCard
                      key={slot.id}
                      slot={slot}
                      rawSlot={rawSlot}
                      userRole={userRole}
                      userId={userId}
                      today={todayIST}
                      isCurrent={isCurrent}
                      onUpdated={refresh}
                    />
                  );
                })}
              </div>

              {/* Stats bar */}
              <div className="animate-fade-up" style={{
                marginTop: 20, padding: '16px', background: 'var(--bg-surface)',
                border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)',
                display: 'flex', gap: 0, justifyContent: 'space-around',
              }}>
                <Stat label="Classes" value={stats.classes} />
                <div style={{ width: 1, background: 'var(--border)' }} />
                <Stat label="Labs" value={stats.labs} />
                <div style={{ width: 1, background: 'var(--border)' }} />
                <Stat label="Extra" value={stats.extra} color="#F59E0B" />
                <div style={{ width: 1, background: 'var(--border)' }} />
                <Stat label="Cancelled" value={stats.cancelled} color="#EF4444" />
              </div>

              {/* Data source note */}
              <div style={{
                marginTop: 12, padding: '10px 14px',
                background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 10,
                fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 6,
              }}>
                <Shield size={11} />
                <span>
                  {isOffline
                    ? '📄 Source: Official Timetable (offline mode)'
                    : '🔴 Live: Shared section timetable — one source for all students in Section M'}
                </span>
              </div>
            </>
          )}
        </>
      )}

      {/* ── Events View ──────────────────────────────────────────────────────── */}
      {view === 'events' && (
        <>
          <div className="animate-fade-up" style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
            <button onClick={downloadICS} className="btn-ghost" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }} id="export-ics">
              <Download size={15} /> Export .ics
            </button>
            <a
              href={`https://calendar.google.com/calendar/r`}
              target="_blank" rel="noopener noreferrer"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px 16px', background: '#4285F415', border: '1px solid #4285F430', borderRadius: 'var(--radius-sm)', color: '#4285F4', textDecoration: 'none', fontSize: 12, fontWeight: 600 }}
            >
              <ExternalLink size={15} /> Google Calendar
            </a>
          </div>

          <div className="animate-fade-up" style={{ padding: '16px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>📅 Add to Google Calendar</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {ACADEMIC_CALENDAR_2026_27.filter(e => e.isKeyDate).map(e => (
                <a key={e.id} href={gcalUrl(e.title, e.startDate, e.endDate, e.description)}
                  target="_blank" rel="noopener noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 10, textDecoration: 'none', color: 'var(--text-primary)', fontSize: 13, fontWeight: 500 }}
                >
                  <span style={{ fontSize: 16 }}>{EVENT_TYPE_CONFIG[e.type].emoji}</span>
                  <span style={{ flex: 1 }}>{e.title}</span>
                  <ExternalLink size={13} color="var(--text-tertiary)" />
                </a>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {upcomingEvents.map(event => {
              const config = EVENT_TYPE_CONFIG[event.type];
              return (
                <div key={event.id} className="animate-fade-up" style={{ background: 'var(--bg-surface)', border: `1px solid ${event.isKeyDate ? config.color + '30' : 'var(--border)'}`, borderRadius: 'var(--radius-md)', overflow: 'hidden', display: 'flex' }}>
                  <div style={{ width: 4, background: config.color, flexShrink: 0 }} />
                  <div style={{ flex: 1, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                          {config.emoji} {event.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
                          {event.startDate}{event.endDate && event.endDate !== event.startDate ? ` → ${event.endDate}` : ''}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 800, color: event.days <= 0 ? '#EF4444' : event.days <= 7 ? '#D97706' : config.color }}>
                          {event.days < 0 ? 'Ongoing' : event.days === 0 ? 'Today!' : `${event.days}d`}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div style={{ height: 20 }} />

      {/* Add Extra Class Modal */}
      <AddExtraClassModal
        isOpen={showExtraModal}
        onClose={() => setShowExtraModal(false)}
        onSaved={refresh}
        userRole={userRole}
        userId={userId}
        sectionId={sectionId}
        presetDate={todayIST}
      />
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div style={{ textAlign: 'center', flex: 1 }}>
      <div style={{ fontSize: 22, fontWeight: 800, color: value > 0 ? (color ?? 'var(--accent)') : 'var(--text-tertiary)' }}>{value}</div>
      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600, marginTop: 2 }}>{label}</div>
    </div>
  );
}
