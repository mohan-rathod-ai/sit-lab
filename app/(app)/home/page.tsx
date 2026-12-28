'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Cloud,
  CloudOff,
  Flame,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SUBJECTS, type TimetableEntry } from '@/lib/timetable-data';
import { NextClassCard } from '@/components/home/NextClassCard';
import { TodayTimeline } from '@/components/home/TodayTimeline';
import { TasksWidget } from '@/components/home/TasksWidget';
import { AIInsightCard } from '@/components/home/AIInsightCard';
import { CountdownBanner } from '@/components/calendar/CountdownBanner';
import { FeatureArcStrip } from '@/components/home/FeatureArcStrip';
import {
  getGreeting,
  getNextClass,
  getCurrentClass,
  timeToMinutes,
  getCurrentTimeMinutes,
} from '@/lib/time-utils';

// ─── IST-aware helpers ────────────────────────────────────────────────────────

function getISTNow(): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 5.5 * 60 * 60 * 1000);
}

function getISTDayOfWeek(): number {
  return getISTNow().getDay();
}

function formatDateIST(): string {
  return getISTNow().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

// ─── Sync Badge ───────────────────────────────────────────────────────────────

function SyncBadge({ isSyncing, lastSynced }: { isSyncing: boolean; lastSynced: string | null }) {
  const [isOnline, setIsOnline] = useState(true);
  useEffect(() => {
    const sync = () => setIsOnline(navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '5px 11px',
        borderRadius: 999,
        background: 'rgba(255,255,255,0.18)',
        border: '1px solid rgba(255,255,255,0.28)',
        backdropFilter: 'blur(12px)',
        fontSize: 11,
        fontWeight: 700,
        color: '#FFFFFF',
      }}
    >
      {!isOnline ? (
        <>
          <CloudOff size={12} /> Offline
        </>
      ) : isSyncing ? (
        <>
          <span className="sync-dot sync-dot-syncing" /> Syncing…
        </>
      ) : (
        <>
          <Cloud size={12} style={{ color: '#FEF08A' }} />
          Synced{lastSynced ? ` · ${lastSynced}` : ''}
        </>
      )}
    </span>
  );
}

// ─── Notification Prompt ──────────────────────────────────────────────────────

function NotificationCard({ onEnable, onDismiss }: { onEnable: () => void; onDismiss: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        borderRadius: 26,
        background: 'linear-gradient(135deg, #1E3A8A 0%, #1D5CE5 100%)',
        color: '#FFFFFF',
        border: '1.5px solid rgba(255,255,255,0.2)',
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        flexWrap: 'wrap',
        boxShadow: '0 14px 32px rgba(29, 92, 229, 0.24)',
      }}
    >
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          background: 'rgba(250, 204, 21, 0.2)',
          color: '#FDE047',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Bell size={20} />
      </div>
      <div style={{ flex: '1 1 200px' }}>
        <div className="font-display" style={{ fontSize: 15, fontWeight: 600 }}>
          Turn on smart class reminders
        </div>
        <div style={{ fontSize: 12.5, opacity: 0.84, marginTop: 2 }}>
          Get a friendly heads-up 15 minutes before every session, even offline.
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          id="enable-notifications-btn"
          onClick={onEnable}
          className="btn-coin"
          style={{ padding: '8px 16px', fontSize: 12.5 }}
        >
          Enable
        </button>
        <button
          onClick={onDismiss}
          aria-label="Dismiss notification prompt"
          style={{
            background: 'rgba(255,255,255,0.14)',
            border: 'none',
            borderRadius: '50%',
            width: 32,
            height: 32,
            cursor: 'pointer',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={15} />
        </button>
      </div>
    </motion.div>
  );
}

// ─── Day Progress Ring ────────────────────────────────────────────────────────

function DayProgressRing({ percent }: { percent: number }) {
  const r = 19;
  const circ = 2 * Math.PI * r;
  const offset = circ - (percent / 100) * circ;
  return (
    <div style={{ position: 'relative', width: 48, height: 48, flexShrink: 0 }}>
      <svg width="48" height="48" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="24" cy="24" r={r} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="4" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="#FDE047"
          strokeWidth="4"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.4,0,0.2,1)' }}
        />
      </svg>
      <div
        className="font-mono-num"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 10.5,
          fontWeight: 700,
          color: '#FFFFFF',
        }}
      >
        {Math.round(percent)}%
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const { data, isLoaded, completeTask, isSyncing, lastSynced, updateSettings } = useApp();
  const [now, setNow] = useState(() => new Date());
  const [notifPromptDismissed, setNotifPromptDismissed] = useState(false);
  const [notifPromptForced, setNotifPromptForced] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const canUseNotifications = typeof window !== 'undefined' && 'Notification' in window;
  const browserNotifGranted = canUseNotifications && Notification.permission === 'granted';
  const showNotifCard =
    isLoaded &&
    canUseNotifications &&
    !notifPromptDismissed &&
    !browserNotifGranted &&
    (notifPromptForced ||
      ((data.settings.notificationsPermission ?? 'default') !== 'dismissed' &&
        (data.settings.notificationsPermission ?? 'default') !== 'denied'));

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) return;
    const result = await Notification.requestPermission();
    updateSettings({ notificationsPermission: result as 'granted' | 'denied' | 'default' });
    setNotifPromptDismissed(true);
    setNotifPromptForced(false);
    if (result === 'granted') {
      new Notification('ClassFlow Reminders Active', {
        body: "You'll get a heads-up before each class.",
        icon: '/icon-192.png',
      });
    }
  };

  const handleDismissNotif = () => {
    updateSettings({ notificationsPermission: 'dismissed' });
    setNotifPromptDismissed(true);
    setNotifPromptForced(false);
  };

  const istDayOfWeek = getISTDayOfWeek();
  const isSunday = istDayOfWeek === 0;

  const todayClasses: TimetableEntry[] = useMemo(() => {
    if (!isLoaded || isSunday) return [];
    return data.timetable
      .filter(e => e.day === istDayOfWeek && e.active)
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

  const freePeriodMinutes = useMemo(() => {
    if (!nextClass || currentClass) return 0;
    const nowMin = getCurrentTimeMinutes();
    const start = timeToMinutes(nextClass.startTime);
    return Math.max(0, start - nowMin);
  }, [nextClass, currentClass]);

  const greeting = getGreeting();
  const dateStr = formatDateIST();
  const firstName = data.settings.name?.split(' ')[0] || 'Student';

  const practiceTasks = data.tasks.filter(t => t.category === 'practice');
  const maxStreak = practiceTasks.reduce((max, t) => Math.max(max, t.streakCount ?? 0), 0);
  const todayPractice = practiceTasks.filter(t => t.status === 'pending').length;
  const pendingAcademic = data.tasks.filter(t => t.status === 'pending' && t.category === 'academic').length;
  const completedToday = data.tasks.filter(t => {
    if (t.status !== 'completed' || !t.completedAt) return false;
    return new Date(t.completedAt).toDateString() === new Date().toDateString();
  }).length;

  const dayProgress = useMemo(() => {
    const nowMin = getCurrentTimeMinutes();
    return Math.max(0, Math.min(100, ((nowMin - 8 * 60) / (10 * 60)) * 100));
  }, []);

  if (!isLoaded) {
    return (
      <div className="screen">
        <div className="skeleton" style={{ height: 320, borderRadius: 34, marginBottom: 20 }} />
        <div className="bento-stats-grid" style={{ marginBottom: 20 }}>
          <div className="skeleton" style={{ height: 138, borderRadius: 26 }} />
          <div className="skeleton" style={{ height: 138, borderRadius: 26 }} />
          <div className="skeleton" style={{ height: 138, borderRadius: 26 }} />
          <div className="skeleton" style={{ height: 138, borderRadius: 26 }} />
        </div>
      </div>
    );
  }

  const upcomingExams = data.exams
    .filter(e => new Date(e.date) >= now)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 4);

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* ─── Signature Royal Cobalt 3D Mascot Hero (Kidtopia + Recenter inspired) ─── */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="hero-v2"
      >
        <div className="hero-rings-clip" />

        <div className="hero-inner">
          {/* Top Status Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Link
                href="/profile"
                prefetch={false}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '4px 12px 4px 4px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.18)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  color: '#FFFFFF',
                  textDecoration: 'none',
                  fontFamily: 'var(--font-display)',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: '#DBEAFE',
                    display: 'inline-flex',
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    border: '1.5px solid #FFFFFF',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/characters/ai-buddy.webp"
                    alt=""
                    style={{ width: 26, height: 26, objectFit: 'contain' }}
                  />
                </span>
                <span>{firstName}</span>
              </Link>
              <SyncBadge isSyncing={isSyncing} lastSynced={lastSynced} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {/* Golden streak pill */}
              <Link
                href="/tasks"
                prefetch={false}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'linear-gradient(180deg, #FEF08A 0%, #FACC15 100%)',
                  color: '#422006',
                  fontFamily: 'var(--font-display)',
                  fontSize: 12.5,
                  fontWeight: 700,
                  textDecoration: 'none',
                  boxShadow: '0 6px 16px rgba(245, 158, 11, 0.34)',
                }}
              >
                <Flame size={13} fill="#EA580C" color="#EA580C" />
                <span>{maxStreak}d</span>
              </Link>

              {!isSunday && <DayProgressRing percent={dayProgress} />}

              {typeof window !== 'undefined' && 'Notification' in window && (
                <button
                  type="button"
                  onClick={() => {
                    if (!browserNotifGranted) {
                      setNotifPromptDismissed(false);
                      setNotifPromptForced(true);
                    }
                  }}
                  aria-label="Notification status"
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    border: '1.5px solid rgba(255,255,255,0.28)',
                    background: 'rgba(255,255,255,0.16)',
                    color: Notification.permission === 'granted' ? '#FDE047' : '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {Notification.permission === 'granted' ? <Bell size={16} /> : <BellOff size={16} />}
                </button>
              )}
            </div>
          </div>

          {/* Hero Split Grid: Copy Left + Pop-Out Blue 3D Character Right */}
          <div className="hero-top-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  alignSelf: 'flex-start',
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.16)',
                  border: '1px solid rgba(255,255,255,0.25)',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#4ADE80',
                    boxShadow: '0 0 0 3px rgba(74, 222, 128, 0.28)',
                  }}
                />
                {dateStr}
              </span>

              <h1 className="hero-v2-title">
                {greeting},{' '}
                <span style={{ color: '#FEF08A' }}>{firstName}!</span>
              </h1>

              <p
                style={{
                  fontSize: 'clamp(13.5px, 1.8vw, 15.5px)',
                  color: 'rgba(239, 246, 255, 0.92)',
                  maxWidth: 480,
                  lineHeight: 1.5,
                }}
              >
                {isSunday
                  ? 'Rest day — recharge, browse saved papers, and get ready for Monday.'
                  : `${todayClasses.length} classes today · ${pendingAcademic} tasks pending · ${completedToday} finished.`}
              </p>

              {/* CTA Row */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginTop: 6,
                }}
              >
                <Link href="/question-papers" prefetch={false} className="btn-coin">
                  <span>Question Papers</span>
                  <span className="btn-coin-arrow">
                    <ArrowUpRight size={15} strokeWidth={2.5} />
                  </span>
                </Link>
                <Link href="/schedule" prefetch={false} className="btn-hero-white">
                  <CalendarDays size={15} />
                  <span>View Schedule</span>
                </Link>
              </div>
            </div>

            {/* 3D Blue Student Mascot Stage */}
            <div className="hero-mascot-stage">
              <div className="hero-mascot-glow" />

              {/* Floating Recenter-style chips */}
              <motion.span
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25, duration: 0.4 }}
                className="floating-chip"
                style={{ top: 26, left: '6%' }}
              >
                <Sparkles size={12} color="#1D5CE5" />
                <span>{isSunday ? 'Weekend' : `${todayClasses.length} Classes`}</span>
              </motion.span>

              <motion.span
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35, duration: 0.4 }}
                className="floating-chip"
                style={{ bottom: 26, right: '4%' }}
              >
                <CheckCircle2 size={12} color="#10B981" />
                <span>{completedToday} Done Today</span>
              </motion.span>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/characters/hero.webp"
                alt="ClassFlow 3D Student Mascot"
                className="hero-mascot-img"
                draggable={false}
              />
            </div>
          </div>
        </div>
      </motion.section>

      {/* ─── Notification Permission Card ─── */}
      {showNotifCard && (
        <NotificationCard onEnable={handleEnableNotifications} onDismiss={handleDismissNotif} />
      )}

      {/* ─── Pop-Out 3D Character Campus Spaces ─── */}
      <FeatureArcStrip
        counts={{
          tasks: pendingAcademic,
          notes: data.notes.length,
          classes: todayClasses.length,
        }}
      />

      {/* ─── Soft Pastel Bento Stats ─── */}
      <section aria-label="Dashboard overview">
        <div className="bento-stats-grid">
          {/* Cobalt Blue Highlight Tile */}
          <Link
            href="/schedule"
            prefetch={false}
            className="bento-tile"
            style={{
              background: 'linear-gradient(150deg, #2D74FF 0%, #1644B8 100%)',
              color: '#FFFFFF',
              border: 'none',
              textDecoration: 'none',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.88 }}>
                {isSunday ? 'Weekend' : 'Classes Today'}
              </span>
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 11,
                  background: 'rgba(255,255,255,0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CalendarDays size={15} />
              </span>
            </div>
            <div>
              <div className="font-display" style={{ fontSize: 38, fontWeight: 700, lineHeight: 1 }}>
                {isSunday ? 'OFF' : todayClasses.length}
              </div>
              <div style={{ fontSize: 11.5, opacity: 0.84, marginTop: 6 }}>
                {isSunday ? 'Resumes Monday' : `${Math.round(dayProgress)}% of day done`}
              </div>
            </div>
          </Link>

          {/* Soft Ice-White Tile */}
          <Link
            href="/tasks"
            prefetch={false}
            className="bento-tile"
            style={{
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              textDecoration: 'none',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)' }}>
                Tasks Pending
              </span>
              <CheckCircle2 size={18} style={{ color: '#10B981' }} />
            </div>
            <div>
              <div className="font-display" style={{ fontSize: 38, fontWeight: 700, lineHeight: 1 }}>
                {pendingAcademic}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 6 }}>
                {completedToday} completed today
              </div>
            </div>
          </Link>

          {/* Golden Coin Streak Tile */}
          <Link
            href="/tasks"
            prefetch={false}
            className="bento-tile"
            style={{
              background: 'linear-gradient(155deg, #FEF08A 0%, #FACC15 100%)',
              color: '#422006',
              border: '1.5px solid rgba(255,255,255,0.8)',
              textDecoration: 'none',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>Streak</span>
              <Flame size={18} fill="#EA580C" color="#EA580C" />
            </div>
            <div>
              <div className="font-display" style={{ fontSize: 38, fontWeight: 700, lineHeight: 1 }}>
                {maxStreak > 0 ? `${maxStreak}d` : '0d'}
              </div>
              <div style={{ fontSize: 11.5, opacity: 0.78, marginTop: 6 }}>
                {todayPractice > 0 ? `${todayPractice} practice left` : 'Keep going!'}
              </div>
            </div>
          </Link>

          {/* Soft Periwinkle Exams Tile */}
          <Link
            href="/calendar"
            prefetch={false}
            className="bento-tile"
            style={{
              background: 'linear-gradient(155deg, #E0E7FF 0%, #C7D2FE 100%)',
              color: '#1E1B4B',
              border: '1.5px solid rgba(255,255,255,0.75)',
              textDecoration: 'none',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.75 }}>Exams</span>
              <ArrowUpRight size={17} color="#4338CA" />
            </div>
            <div>
              <div className="font-display" style={{ fontSize: 38, fontWeight: 700, lineHeight: 1 }}>
                {data.exams.length}
              </div>
              <div style={{ fontSize: 11.5, opacity: 0.72, marginTop: 6 }}>Tracked</div>
            </div>
          </Link>
        </div>
      </section>

      {/* ─── Countdown Banner ─── */}
      <CountdownBanner />

      {/* ─── Main Multi-Column Workspace Grid ─── */}
      <div className="home-main-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          <NextClassCard nextClass={nextClass} currentClass={currentClass} />

          {!isSunday && (
            <section>
              <div className="section-header" style={{ marginBottom: 12 }}>
                <span className="section-title font-display" style={{ fontSize: 14, textTransform: 'none', letterSpacing: '-0.01em', color: 'var(--text-primary)' }}>
                  Today&apos;s Schedule
                </span>
                <Link
                  href="/schedule"
                  style={{
                    fontSize: 12.5,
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          {(freePeriodMinutes >= 20 || !data.settings.aiApiKey) && (
            <AIInsightCard
              nextClass={nextClass}
              freePeriodMinutes={freePeriodMinutes}
              hasApiKey={!!data.settings.aiApiKey}
            />
          )}

          <TasksWidget tasks={data.tasks} onComplete={completeTask} />

          {upcomingExams.length > 0 && (
            <section>
              <div className="section-header" style={{ marginBottom: 12 }}>
                <span className="section-title font-display" style={{ fontSize: 14, textTransform: 'none', letterSpacing: '-0.01em', color: 'var(--text-primary)' }}>
                  Upcoming Exams
                </span>
                <Link
                  href="/calendar"
                  style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', textDecoration: 'none' }}
                >
                  Calendar →
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {upcomingExams.map(exam => {
                  const sub = SUBJECTS[exam.subjectId];
                  const days = Math.ceil((new Date(exam.date).getTime() - now.getTime()) / 86400000);
                  const urgent = days <= 3;
                  return (
                    <div
                      key={exam.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '14px 16px',
                        background: urgent ? 'rgba(244, 63, 94, 0.08)' : 'var(--bg-surface)',
                        border: `1.5px solid ${urgent ? 'rgba(244, 63, 94, 0.28)' : 'var(--border)'}`,
                        borderRadius: 22,
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 15,
                          background: (sub?.colorHex ?? '#1D5CE5') + '1A',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 19,
                          flexShrink: 0,
                        }}
                      >
                        {sub?.icon ?? '📝'}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="font-display" style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
                          {exam.title}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 1 }}>
                          {sub?.shortName ?? exam.subjectId}
                          {exam.time ? ` · ${exam.time}` : ''}
                        </div>
                      </div>
                      <span
                        className="font-display"
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: '5px 11px',
                          borderRadius: 999,
                          background: urgent ? '#F43F5E' : 'var(--bg-elevated)',
                          color: urgent ? '#FFFFFF' : 'var(--accent)',
                        }}
                      >
                        {days <= 0 ? 'Today' : days === 1 ? '1d' : `${days}d`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
