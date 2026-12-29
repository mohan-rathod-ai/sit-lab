'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Bell,
  BellOff,
  BookOpen,
  CalendarDays,
  ChevronRight,
  FileText,
  Flame,
  GraduationCap,
  Layers,
  ListChecks,
  MessageSquare,
  BarChart3,
  Settings,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SUBJECTS, type TimetableEntry } from '@/lib/timetable-data';
import { NextClassCard } from '@/components/home/NextClassCard';
import { TodayTimeline } from '@/components/home/TodayTimeline';
import { TasksWidget } from '@/components/home/TasksWidget';
import {
  getGreeting,
  getNextClass,
  getCurrentClass,
  timeToMinutes,
  getCurrentTimeMinutes,
} from '@/lib/time-utils';

function getISTNow(): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 5.5 * 60 * 60 * 1000);
}

function formatDateCompact(): string {
  return getISTNow().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export default function HomePage() {
  const { data, isLoaded, completeTask, updateSettings } = useApp();
  const [now, setNow] = useState(() => new Date());
  const [notifPromptOpen, setNotifPromptOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const canUseNotifications = typeof window !== 'undefined' && 'Notification' in window;
  const browserNotifGranted = canUseNotifications && Notification.permission === 'granted';

  const handleEnableNotifications = async () => {
    if (!canUseNotifications) return;
    const result = await Notification.requestPermission();
    updateSettings({ notificationsPermission: result as 'granted' | 'denied' | 'default' });
    setNotifPromptOpen(false);
    if (result === 'granted') {
      new Notification('SIT Lab Reminders Active', {
        body: "You'll get a heads-up before each class.",
        icon: '/icon-192.png',
      });
    }
  };

  const istDayOfWeek = getISTNow().getDay();
  const isSunday = istDayOfWeek === 0;

  const todayClasses: TimetableEntry[] = useMemo(() => {
    if (!isLoaded || isSunday) return [];
    return data.timetable
      .filter((e) => e.day === istDayOfWeek && e.active)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }, [data.timetable, isLoaded, isSunday, istDayOfWeek]);

  const currentClass = useMemo(() => {
    if (!isLoaded || isSunday) return null;
    return getCurrentClass(data.timetable);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.timetable, isLoaded, now, isSunday]);

  const nextClass = useMemo(() => {
    if (!isLoaded) return null;
    return getNextClass(data.timetable);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.timetable, isLoaded, now]);

  const greeting = getGreeting();
  const dateStr = formatDateCompact();
  const firstName = data.settings.name?.split(' ')[0] || 'Student';

  const maxStreak = data.tasks
    .filter((t) => t.category === 'practice')
    .reduce((max, t) => Math.max(max, t.streakCount ?? 0), 0);
  const pendingTasks = data.tasks.filter((t) => t.status === 'pending').length;
  const completedToday = data.tasks.filter((t) => {
    if (t.status !== 'completed' || !t.completedAt) return false;
    return new Date(t.completedAt).toDateString() === new Date().toDateString();
  }).length;

  // Overall attendance computed strictly from real saved data (never fabricated)
  const attendanceStats = useMemo(() => {
    const totalsEntries = Object.values(data.attendanceTotals || {});
    if (totalsEntries.length > 0) {
      const present = totalsEntries.reduce((s, r) => s + r.present, 0);
      const total = totalsEntries.reduce((s, r) => s + r.total, 0);
      return total > 0 ? Math.round((present / total) * 100) : null;
    }
    if (data.attendance.length > 0) {
      const present = data.attendance.filter((r) => r.status === 'present').length;
      return Math.round((present / data.attendance.length) * 100);
    }
    return null;
  }, [data.attendanceTotals, data.attendance]);

  const dayProgress = useMemo(() => {
    const nowMin = getCurrentTimeMinutes();
    return Math.round(Math.max(0, Math.min(100, ((nowMin - 8 * 60) / (10 * 60)) * 100)));
  }, []);

  const upcomingExams = useMemo(
    () =>
      data.exams
        .filter((e) => new Date(e.date) >= now)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .slice(0, 3),
    [data.exams, now]
  );

  if (!isLoaded) {
    return (
      <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="skeleton" style={{ height: 192, borderRadius: 22 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <div className="skeleton" style={{ height: 72, borderRadius: 16 }} />
          <div className="skeleton" style={{ height: 72, borderRadius: 16 }} />
          <div className="skeleton" style={{ height: 72, borderRadius: 16 }} />
        </div>
        <div className="skeleton" style={{ height: 164, borderRadius: 20 }} />
      </div>
    );
  }

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* ─── Compact Mobile Top App Bar (Profile, Notifications, Settings) ─── */}
      <div className="app-topbar-mobile">
        <Link
          href="/profile"
          prefetch={false}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 9,
            textDecoration: 'none',
            minWidth: 0,
            minHeight: 44,
          }}
        >
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 100%)',
              display: 'inline-flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              overflow: 'hidden',
              border: '1.5px solid #FFFFFF',
              flexShrink: 0,
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/characters/hero.webp" alt="Profile" style={{ width: 32, height: 32, objectFit: 'contain' }} />
          </span>
          <span
            className="font-display"
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            SIT Lab
          </span>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => {
              if (!browserNotifGranted) setNotifPromptOpen((v) => !v);
            }}
            aria-label={browserNotifGranted ? 'Notifications enabled' : 'Enable notifications'}
            className="icon-btn-touch"
          >
            {browserNotifGranted ? (
              <Bell size={18} color="var(--accent)" />
            ) : (
              <BellOff size={18} color="var(--text-secondary)" />
            )}
          </button>
          <Link href="/profile" prefetch={false} aria-label="Settings and profile" className="icon-btn-touch">
            <Settings size={18} />
          </Link>
        </div>
      </div>

      {/* Inline Notification Prompt (only when user taps bell) */}
      {notifPromptOpen && canUseNotifications && !browserNotifGranted && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 16,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <Bell size={16} color="var(--accent)" style={{ flexShrink: 0 }} />
          <div style={{ flex: 1, fontSize: 12.5, color: 'var(--text-primary)' }}>
            Enable class reminders 15 min before sessions?
          </div>
          <button
            type="button"
            onClick={handleEnableNotifications}
            style={{
              minHeight: 36,
              padding: '0 12px',
              borderRadius: 10,
              background: 'var(--accent)',
              color: '#FFFFFF',
              border: 'none',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Enable
          </button>
          <button
            type="button"
            onClick={() => setNotifPromptOpen(false)}
            aria-label="Close reminder prompt"
            style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 6 }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ─── Compact Greeting Card (200–236px max, mascot docked right) ─── */}
      <section className="compact-hero" aria-label="Greeting summary">
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, zIndex: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: 'rgba(239,246,255,0.9)' }}>
              {dateStr}
            </span>
            <span
              className="tabular-nums"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '2px 8px',
                borderRadius: 999,
                background: '#FACC15',
                color: '#422006',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              <Flame size={11} fill="#EA580C" color="#EA580C" /> {maxStreak}d streak
            </span>
          </div>

          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(1.3rem, 5.2vw, 1.85rem)',
              fontWeight: 700,
              lineHeight: 1.12,
              color: '#FFFFFF',
            }}
          >
            {greeting}, <span style={{ color: '#FDE047' }}>{firstName}</span>
          </h1>

          <p style={{ fontSize: 12.5, color: 'rgba(239,246,255,0.88)', lineHeight: 1.4 }}>
            {isSunday
              ? 'Weekend — great time to catch up or rest.'
              : `${completedToday} task${completedToday === 1 ? '' : 's'} done today`}
          </p>

          {/* Daily progress bar */}
          <div style={{ marginTop: 4, maxWidth: 260 }}>
            <div
              className="tabular-nums"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 10.5,
                fontWeight: 600,
                color: 'rgba(239,246,255,0.86)',
                marginBottom: 4,
              }}
            >
              <span>Daily progress</span>
              <span>{isSunday ? 'Rest day' : `${dayProgress}%`}</span>
            </div>
            <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${isSunday ? 100 : dayProgress}%`,
                  background: '#FDE047',
                  borderRadius: 999,
                }}
              />
            </div>
          </div>
        </div>

        {/* 3D Mascot docked cleanly on right */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/characters/hero.webp"
          alt="SIT Lab 3D student mascot"
          draggable={false}
          style={{
            width: 'clamp(108px, 28vw, 152px)',
            height: 'clamp(124px, 32vw, 166px)',
            objectFit: 'contain',
            objectPosition: 'bottom center',
            marginRight: -6,
            marginBottom: -14,
            filter: 'drop-shadow(0 10px 14px rgba(9, 28, 86, 0.32))',
            flexShrink: 0,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        />
      </section>

      {/* ─── 3 Compact Stat Cards (Classes, Pending Tasks, Attendance) ─── */}
      <section
        aria-label="Key statistics"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 8,
        }}
      >
        <Link href="/schedule" prefetch={false} className="stat-mini">
          <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            Classes
          </span>
          <span className="font-display tabular-nums" style={{ fontSize: 'clamp(1.2rem, 5vw, 1.55rem)', fontWeight: 700, color: 'var(--accent)', lineHeight: 1.1 }}>
            {isSunday ? 'OFF' : todayClasses.length}
          </span>
          <span style={{ fontSize: 10.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {isSunday ? 'Sunday' : 'Today'}
          </span>
        </Link>

        <Link href="/tasks" prefetch={false} className="stat-mini">
          <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            Tasks
          </span>
          <span className="font-display tabular-nums" style={{ fontSize: 'clamp(1.2rem, 5vw, 1.55rem)', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>
            {pendingTasks}
          </span>
          <span style={{ fontSize: 10.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Pending
          </span>
        </Link>

        <Link href="/attendance" prefetch={false} className="stat-mini">
          <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            Attend.
          </span>
          <span
            className="font-display tabular-nums"
            style={{
              fontSize: 'clamp(1.2rem, 5vw, 1.55rem)',
              fontWeight: 700,
              color:
                attendanceStats === null
                  ? 'var(--text-primary)'
                  : attendanceStats >= (data.settings.targetAttendance || 75)
                  ? '#10B981'
                  : '#EF4444',
              lineHeight: 1.1,
            }}
          >
            {attendanceStats === null ? '—' : `${attendanceStats}%`}
          </span>
          <span style={{ fontSize: 10.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {attendanceStats === null ? 'Log in tool' : `Goal ${data.settings.targetAttendance || 75}%`}
          </span>
        </Link>
      </section>

      {/* ─── Next Class Card (immediately below greeting + stats) ─── */}
      <NextClassCard nextClass={nextClass} currentClass={currentClass} />

      {/* ─── 4 Compact Quick Actions ─── */}
      <section
        aria-label="Quick actions"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: 8,
        }}
      >
        <Link href="/question-papers" prefetch={false} className="quick-action-tile">
          <FileText size={20} color="#1D5CE5" />
          <span>Papers</span>
        </Link>
        <Link href="/notes" prefetch={false} className="quick-action-tile">
          <BookOpen size={20} color="#6366F1" />
          <span>Notes</span>
        </Link>
        <Link href="/attendance" prefetch={false} className="quick-action-tile">
          <BarChart3 size={20} color="#10B981" />
          <span>Attend.</span>
        </Link>
        <Link href="/focus" prefetch={false} className="quick-action-tile">
          <Timer size={20} color="#F59E0B" />
          <span>Focus</span>
        </Link>
      </section>

      {/* ─── Main Responsive Grid (Timeline + Tasks & Exams) ─── */}
      <div className="home-main-grid" style={{ gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
          {!isSunday && (
            <section>
              <div className="section-header" style={{ marginBottom: 8 }}>
                <span className="font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Today&apos;s Timetable
                </span>
                <Link
                  href="/schedule"
                  prefetch={false}
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: 'var(--accent)',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 2,
                  }}
                >
                  Full week <ChevronRight size={14} />
                </Link>
              </div>
              <TodayTimeline classes={todayClasses} currentClass={currentClass} />
            </section>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <TasksWidget tasks={data.tasks} onComplete={completeTask} />

          {/* Upcoming Exams */}
          <section>
            <div className="section-header" style={{ marginBottom: 8 }}>
              <span className="font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                Upcoming Exams
              </span>
              <Link
                href="/calendar"
                prefetch={false}
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--accent)',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 2,
                }}
              >
                Calendar <ChevronRight size={14} />
              </Link>
            </div>

            {upcomingExams.length === 0 ? (
              <div
                style={{
                  padding: '14px',
                  borderRadius: 14,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CalendarDays size={16} color="var(--text-tertiary)" />
                  <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>No upcoming exams added</span>
                </div>
                <Link href="/calendar" prefetch={false} style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', textDecoration: 'none' }}>
                  Add
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {upcomingExams.map((exam) => {
                  const sub = SUBJECTS[exam.subjectId];
                  const days = Math.ceil((new Date(exam.date).getTime() - now.getTime()) / 86400000);
                  const urgent = days <= 3;
                  return (
                    <div
                      key={exam.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 14,
                        background: urgent ? 'rgba(244,63,94,0.08)' : 'var(--bg-surface)',
                        border: `1px solid ${urgent ? 'rgba(244,63,94,0.32)' : 'var(--border)'}`,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {exam.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                          {[sub?.shortName ?? exam.subjectId, exam.time].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: urgent ? '#EF4444' : 'var(--accent)',
                          flexShrink: 0,
                        }}
                      >
                        {days <= 0 ? 'Today' : `${days}d`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Compact Academic Tools Strip */}
          <section aria-label="More academic tools">
            <div className="section-header" style={{ marginBottom: 8 }}>
              <span className="font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                Academic Tools
              </span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 8,
              }}
            >
              {[
                { href: '/cgpa', label: 'CGPA Calculator', icon: GraduationCap, color: '#1D5CE5' },
                { href: '/syllabus', label: 'Syllabus Tracker', icon: ListChecks, color: '#10B981' },
                { href: '/flashcards', label: 'Flashcards', icon: Layers, color: '#6366F1' },
                { href: '/faculty', label: 'Faculty Directory', icon: Users, color: '#0284C7' },
                { href: '/community', label: 'Announcements & Groups', icon: MessageSquare, color: '#F59E0B' },
                { href: '/calendar', label: 'Exam Calendar', icon: CalendarDays, color: '#EC4899' },
              ].map(({ href, label, icon: Icon, color }) => (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                    minHeight: 46,
                    padding: '8px 11px',
                    borderRadius: 14,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    textDecoration: 'none',
                    fontSize: 12.5,
                    fontWeight: 600,
                    minWidth: 0,
                  }}
                >
                  <Icon size={17} color={color} style={{ flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {label}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
