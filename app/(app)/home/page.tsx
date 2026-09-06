'use client';
import { useState, useEffect, useMemo } from 'react';
import { Flame } from 'lucide-react';
import Link from 'next/link';
import { useApp } from '@/lib/app-context';
import { SUBJECTS } from '@/lib/timetable-data';
import { NextClassCard } from '@/components/home/NextClassCard';
import { TodayTimeline } from '@/components/home/TodayTimeline';
import { TasksWidget } from '@/components/home/TasksWidget';
import { AIInsightCard } from '@/components/home/AIInsightCard';
import { CountdownBanner } from '@/components/calendar/CountdownBanner';
import {
  getGreeting,
  formatDate,
  getTodayClasses,
  getNextClass,
  getCurrentClass,
  timeToMinutes,
  getCurrentTimeMinutes,
} from '@/lib/time-utils';
import { TimetableEntry } from '@/lib/timetable-data';

export default function HomePage() {
  const { data, isLoaded, completeTask } = useApp();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const todayClasses: TimetableEntry[] = useMemo(() => {
    if (!isLoaded) return [];
    return getTodayClasses(data.timetable);
  }, [data.timetable, isLoaded]);

  const currentClass = useMemo(() => {
    if (!isLoaded) return null;
    return getCurrentClass(data.timetable);
  }, [data.timetable, isLoaded, now]);

  const nextClass = useMemo(() => {
    if (!isLoaded) return null;
    return getNextClass(data.timetable);
  }, [data.timetable, isLoaded, now]);

  const freePeriodMinutes = useMemo(() => {
    if (!nextClass || currentClass) return 0;
    const nowMin = getCurrentTimeMinutes();
    const start = timeToMinutes(nextClass.startTime);
    const diff = start - nowMin;
    return diff > 0 ? diff : 0;
  }, [nextClass, currentClass]);

  const greeting = getGreeting();
  const dateStr = formatDate(now);
  const firstName = data.settings.name?.split(' ')[0] || 'Student';

  // Practice tasks (recurring) - show streak
  const practiceTasks = data.tasks.filter(t => t.category === 'practice');
  const maxStreak = practiceTasks.reduce((max, t) => Math.max(max, t.streakCount ?? 0), 0);
  const todayPractice = practiceTasks.filter(t => t.status === 'pending').length;

  // Today's academic task count
  const pendingToday = data.tasks.filter((t) => {
    if (t.status !== 'pending') return false;
    if (!t.dueDate) return false;
    const due = new Date(t.dueDate + 'T00:00:00');
    const today = new Date();
    return (
      due.getDate() === today.getDate() &&
      due.getMonth() === today.getMonth() &&
      due.getFullYear() === today.getFullYear()
    );
  });

  if (!isLoaded) {
    return (
      <div style={{ padding: 24 }}>
        <div className="skeleton" style={{ height: 28, width: '60%', marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 16, width: '40%', marginBottom: 32 }} />
        <div className="skeleton" style={{ height: 200, marginBottom: 24 }} />
        <div className="skeleton" style={{ height: 120, marginBottom: 24 }} />
      </div>
    );
  }

  return (
    <div className="screen">
      {/* ─── Header ─── */}
      <div className="animate-fade-up" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            {greeting}, {firstName} 👋
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-tertiary)', marginTop: 4, fontWeight: 500 }}>
            {dateStr}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {/* Streak pill */}
          {maxStreak > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 4,
              padding: '6px 12px',
              background: '#FEF3C7', border: '1px solid #FCD34D',
              borderRadius: 'var(--radius-pill)',
              fontSize: 12, fontWeight: 700, color: '#D97706',
            }}>
              🔥 {maxStreak}d streak
            </div>
          )}
          {/* Classes pill */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 4,
            padding: '6px 12px',
            background: 'var(--bg-surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-pill)',
            fontSize: 12, fontWeight: 700, color: '#F59E0B',
          }}>
            <Flame size={13} />
            <span style={{ color: 'var(--text-primary)' }}>{todayClasses.length} classes</span>
          </div>

          <Link
            href="/profile"
            aria-label="Profile and Settings"
            style={{
              width: 40, height: 40, borderRadius: '50%',
              background: 'linear-gradient(135deg, var(--accent), #A855F7)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 16, fontWeight: 800, color: 'white', textDecoration: 'none',
              boxShadow: '0 4px 12px rgba(var(--accent-rgb), 0.35)',
            }}
          >
            {firstName.charAt(0).toUpperCase()}
          </Link>
        </div>
      </div>

      {/* ─── Academic Countdown Banners ─── */}
      <div className="animate-fade-up">
        <CountdownBanner />
      </div>

      {/* ─── Practice tasks stripe ─── */}
      {todayPractice > 0 && (
        <Link href="/tasks" style={{ textDecoration: 'none', display: 'block', marginBottom: 16 }}>
          <div className="animate-fade-up" style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '14px 18px',
            background: 'linear-gradient(135deg, #7C3AED15, #A855F715)',
            border: '1px solid var(--accent)30',
            borderRadius: 'var(--radius-md)',
          }}>
            <span style={{ fontSize: 20 }}>💪</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                {todayPractice} practice task{todayPractice > 1 ? 's' : ''} pending
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                {maxStreak > 0 ? `🔥 ${maxStreak}-day streak — keep it going!` : 'Build your daily streak'}
              </div>
            </div>
            <span style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>→</span>
          </div>
        </Link>
      )}

      {/* ─── Next Class Hero ─── */}
      <div style={{ marginBottom: 28 }}>
        <NextClassCard nextClass={nextClass} currentClass={currentClass} />
      </div>

      {/* ─── AI Insight ─── */}
      {(freePeriodMinutes >= 20 || !data.settings.aiApiKey) && (
        <div style={{ marginBottom: 24 }}>
          <AIInsightCard
            nextClass={nextClass}
            freePeriodMinutes={freePeriodMinutes}
            hasApiKey={!!data.settings.aiApiKey}
          />
        </div>
      )}

      {/* ─── Today's Schedule ─── */}
      <div style={{ marginBottom: 28 }}>
        <div className="section-header" style={{ marginBottom: 12 }}>
          <span className="section-title">Today&apos;s Schedule</span>
          <Link href="/schedule" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', textDecoration: 'none' }}>
            Full week →
          </Link>
        </div>
        <TodayTimeline classes={todayClasses} currentClass={currentClass} />
      </div>

      {/* ─── Tasks ─── */}
      <div style={{ marginBottom: 32 }}>
        <TasksWidget tasks={data.tasks} onComplete={completeTask} />
      </div>

      {/* ─── Upcoming Exams teaser ─── */}
      {data.exams.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div className="section-header" style={{ marginBottom: 12 }}>
            <span className="section-title">Upcoming Exams</span>
            <Link href="/schedule" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', textDecoration: 'none' }}>
              View all →
            </Link>
          </div>
          <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.exams.slice(0, 2).map((exam) => {
              const sub = SUBJECTS[exam.subjectId];
              const days = Math.ceil((new Date(exam.date).getTime() - Date.now()) / 86400000);
              return (
                <div key={exam.id} className="animate-fade-up" style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '14px',
                  background: 'var(--bg-surface)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                }}>
                  <div style={{
                    width: 42, height: 42, borderRadius: 12,
                    background: sub.colorHex + '20',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 18, flexShrink: 0,
                  }}>
                    {sub.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{exam.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{sub.shortName}</div>
                  </div>
                  <div style={{
                    textAlign: 'right', fontSize: 12, fontWeight: 700,
                    color: days <= 3 ? '#EF4444' : days <= 7 ? '#F59E0B' : 'var(--text-secondary)',
                  }}>
                    {days <= 0 ? 'Today!' : days === 1 ? 'Tomorrow' : `${days}d`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ height: 16 }} />
    </div>
  );
}
