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
  TrendingUp,
  X,
  Zap,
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
        padding: '4px 10px',
        borderRadius: 999,
        background: 'rgba(255,255,255,0.14)',
        border: '1px solid rgba(255,255,255,0.22)',
        backdropFilter: 'blur(12px)',
        fontSize: 11,
        fontWeight: 600,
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
          <Cloud size={12} style={{ color: 'var(--lime)' }} />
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
        borderRadius: 'var(--radius-lg)',
        background: 'var(--obsidian)',
        color: '#FFFFFF',
        border: '1px solid rgba(200,255,62,0.28)',
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        flexWrap: 'wrap',
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          background: 'rgba(200,255,62,0.15)',
          color: 'var(--lime)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Bell size={19} />
      </div>
      <div style={{ flex: '1 1 200px' }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>Enable smart class reminders</div>
        <div style={{ fontSize: 12, opacity: 0.72, marginTop: 2 }}>
          Heads-up 15 minutes before every session, even offline.
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          id="enable-notifications-btn"
          onClick={onEnable}
          className="btn-lime"
          style={{ padding: '7px 14px', fontSize: 12 }}
        >
          Enable
        </button>
        <button
          onClick={onDismiss}
          aria-label="Dismiss notification prompt"
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: '50%',
            width: 30,
            height: 30,
            cursor: 'pointer',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={14} />
        </button>
      </div>
    </motion.div>
  );
}

// ─── Day Progress Ring ────────────────────────────────────────────────────────

function DayProgressRing({ percent }: { percent: number }) {
  const r = 20;
  const circ = 2 * Math.PI * r;
  const offset = circ - (percent / 100) * circ;
  return (
    <div style={{ position: 'relative', width: 52, height: 52, flexShrink: 0 }}>
      <svg width="52" height="52" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="26" cy="26" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="4" />
        <circle
          cx="26"
          cy="26"
          r={r}
          fill="none"
          stroke="var(--lime)"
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
          fontSize: 11,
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
        <div className="skeleton" style={{ height: 320, borderRadius: 'var(--radius-xl)', marginBottom: 20 }} />
        <div className="bento-stats-grid" style={{ marginBottom: 20 }}>
          <div className="skeleton" style={{ height: 148, borderRadius: 'var(--radius-lg)' }} />
          <div className="skeleton" style={{ height: 148, borderRadius: 'var(--radius-lg)' }} />
          <div className="skeleton" style={{ height: 148, borderRadius: 'var(--radius-lg)' }} />
          <div className="skeleton" style={{ height: 148, borderRadius: 'var(--radius-lg)' }} />
        </div>
      </div>
    );
  }

  const upcomingExams = data.exams
    .filter(e => new Date(e.date) >= now)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 4);

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* ─── Hero Banner (Aeline Sky/Emerald + Astro Condensed + Creative Sparks Grid) ─── */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="hero-v2"
      >
        <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Top Status Pill Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 12px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.22)',
                  fontSize: 11,
                  fontWeight: 650,
                  letterSpacing: '0.03em',
                }}
              >
                <Sparkles size={12} style={{ color: 'var(--lime)' }} />
                {dateStr}
              </span>
              <SyncBadge isSyncing={isSyncing} lastSynced={lastSynced} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
                    border: '1px solid rgba(255,255,255,0.22)',
                    background: 'rgba(255,255,255,0.12)',
                    color: Notification.permission === 'granted' ? 'var(--lime)' : '#FFFFFF',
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

          {/* Center Editorial Hero Copy */}
          <div style={{ textAlign: 'center', maxWidth: 820, margin: '6px auto 0' }}>
            <h1 className="hero-v2-title">
              {greeting},{' '}
              <span style={{ color: 'var(--lime)' }}>{firstName}</span>
            </h1>
            <p
              style={{
                fontSize: 'clamp(13px, 1.8vw, 16px)',
                color: 'rgba(255,255,255,0.84)',
                marginTop: 12,
                maxWidth: 560,
                marginInline: 'auto',
                lineHeight: 1.55,
              }}
            >
              {isSunday
                ? 'Rest day — recharge, review saved papers, and set up your week ahead.'
                : `${todayClasses.length} classes scheduled today · ${pendingAcademic} tasks pending · ${completedToday} finished today.`}
            </p>

            {/* Primary Pill CTA Row */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                flexWrap: 'wrap',
                marginTop: 22,
              }}
            >
              <Link href="/question-papers" prefetch={false} className="btn-lime">
                <span>Question Papers</span>
                <span className="btn-lime-arrow">
                  <ArrowUpRight size={15} strokeWidth={2.5} />
                </span>
              </Link>
              <Link
                href="/schedule"
                prefetch={false}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '12px 20px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 650,
                  textDecoration: 'none',
                  backdropFilter: 'blur(12px)',
                  transition: 'background 0.2s ease',
                }}
              >
                <CalendarDays size={15} />
                <span>View Schedule</span>
              </Link>
            </div>
          </div>

          {/* Signature Curved Showcase Strip inside Hero */}
          <FeatureArcStrip
            counts={{
              tasks: pendingAcademic + todayPractice,
              notes: data.notes.length,
              classes: todayClasses.length,
            }}
          />
        </div>
      </motion.section>

      {/* ─── Notification Permission Card ─── */}
      {showNotifCard && (
        <NotificationCard onEnable={handleEnableNotifications} onDismiss={handleDismissNotif} />
      )}

      {/* ─── Editorial Heading + Asymmetric Bento KPI Grid (Image 5 Aeline) ─── */}
      <section aria-label="Dashboard overview" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ textAlign: 'center', paddingTop: 6 }}>
          <div
            className="font-mono-num"
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: 'var(--text-tertiary)',
              marginBottom: 8,
            }}
          >
            • Student Command Center
          </div>
          <h2 className="editorial-heading">
            Built to keep your day{' '}
            <span
              className="inline-badge-dot"
              style={{ background: 'var(--sky)', color: '#FFFFFF' }}
              aria-hidden="true"
            >
              <Zap size={14} strokeWidth={2.6} />
            </span>{' '}
            sharper and{' '}
            <span
              className="inline-badge-dot"
              style={{ background: 'var(--lime)', color: 'var(--lime-ink)' }}
              aria-hidden="true"
            >
              <TrendingUp size={14} strokeWidth={2.6} />
            </span>{' '}
            faster
          </h2>
        </div>

        <div className="bento-stats-grid">
          {/* Cobalt Blue Highlight Tile */}
          <Link
            href="/schedule"
            prefetch={false}
            className="bento-tile"
            style={{
              background: 'linear-gradient(155deg, #1677FF 0%, #0A4AC2 100%)',
              color: '#FFFFFF',
              border: 'none',
              textDecoration: 'none',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.85 }}>
                {isSunday ? 'Weekend' : 'Classes Today'}
              </span>
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CalendarDays size={15} />
              </span>
            </div>
            <div>
              <div
                className="font-display"
                style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }}
              >
                {isSunday ? 'OFF' : todayClasses.length}
              </div>
              <div style={{ fontSize: 12, opacity: 0.8, marginTop: 6 }}>
                {isSunday ? 'Next classes on Monday' : `${Math.round(dayProgress)}% of day completed`}
              </div>
            </div>
          </Link>

          {/* Clean Light Surface Tile */}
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
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)' }}>
                Tasks Pending
              </span>
              <CheckCircle2 size={17} style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <div
                className="font-display"
                style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }}
              >
                {pendingAcademic}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 6 }}>
                {completedToday} completed today
              </div>
            </div>
          </Link>

          {/* Signature Acid-Lime KPI Tile */}
          <Link
            href="/tasks"
            prefetch={false}
            className="bento-tile"
            style={{
              background: 'var(--lime)',
              color: 'var(--lime-ink)',
              border: '1px solid rgba(10,14,12,0.08)',
              textDecoration: 'none',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.78 }}>Practice Streak</span>
              <Flame size={18} />
            </div>
            <div>
              <div
                className="font-display"
                style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }}
              >
                {maxStreak > 0 ? `${maxStreak}d` : '0d'}
              </div>
              <div style={{ fontSize: 12, opacity: 0.76, marginTop: 6 }}>
                {todayPractice > 0 ? `${todayPractice} practice left` : 'Keep momentum going'}
              </div>
            </div>
          </Link>

          {/* Obsidian Contrast Dark Tile */}
          <Link
            href="/calendar"
            prefetch={false}
            className="bento-tile"
            style={{
              background: 'var(--obsidian)',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.1)',
              textDecoration: 'none',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.72 }}>Exams</span>
              <ArrowUpRight size={16} style={{ color: 'var(--lime)' }} />
            </div>
            <div>
              <div
                className="font-display"
                style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }}
              >
                {data.exams.length}
              </div>
              <div style={{ fontSize: 12, opacity: 0.65, marginTop: 6 }}>Tracked</div>
            </div>
          </Link>
        </div>
      </section>

      {/* ─── Countdown Banner ─── */}
      <CountdownBanner />

      {/* ─── Main Multi-Column Workspace Grid (stacks cleanly on phone!) ─── */}
      <div className="home-main-grid">
        {/* Left Column: Next Class + Today's Timeline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          <NextClassCard nextClass={nextClass} currentClass={currentClass} />

          {!isSunday && (
            <section>
              <div className="section-header" style={{ marginBottom: 12 }}>
                <span className="section-title" style={{ fontFamily: 'var(--font-mono)' }}>
                  Today&apos;s Schedule
                </span>
                <Link
                  href="/schedule"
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

        {/* Right Column: AI Insight + Tasks + Upcoming Exams */}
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
                <span className="section-title" style={{ fontFamily: 'var(--font-mono)' }}>
                  Upcoming Exams
                </span>
                <Link
                  href="/calendar"
                  style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', textDecoration: 'none' }}
                >
                  Calendar →
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
                        background: urgent ? 'rgba(239, 68, 68, 0.08)' : 'var(--bg-surface)',
                        border: `1px solid ${urgent ? 'rgba(239, 68, 68, 0.28)' : 'var(--border)'}`,
                        borderRadius: 'var(--radius-md)',
                      }}
                    >
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 12,
                          background: (sub?.colorHex ?? '#0DA352') + '18',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 18,
                          flexShrink: 0,
                        }}
                      >
                        {sub?.icon ?? '📝'}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {exam.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                          {sub?.shortName ?? exam.subjectId}
                          {exam.time ? ` · ${exam.time}` : ''}
                        </div>
                      </div>
                      <span
                        className="font-mono-num"
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background: urgent ? '#EF4444' : 'var(--bg-elevated)',
                          color: urgent ? '#FFFFFF' : 'var(--text-primary)',
                        }}
                      >
                        {days <= 0 ? 'TODAY' : days === 1 ? '1D' : `${days}D`}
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
