'use client';
import { useState, useEffect, useMemo } from 'react';
import { Flame, TrendingUp, BookOpen, CheckSquare, Clock, ChevronRight, Zap, Cloud, CloudOff, Bell, BellOff, X } from 'lucide-react';
import Link from 'next/link';
import { useApp } from '@/lib/app-context';
import { SUBJECTS } from '@/lib/timetable-data';
import { NextClassCard } from '@/components/home/NextClassCard';
import { TodayTimeline } from '@/components/home/TodayTimeline';
import { TasksWidget } from '@/components/home/TasksWidget';
import { AIInsightCard } from '@/components/home/AIInsightCard';
import { CountdownBanner } from '@/components/calendar/CountdownBanner';
import {
  getGreeting, formatDate, getTodayClasses, getNextClass,
  getCurrentClass, timeToMinutes, getCurrentTimeMinutes,
} from '@/lib/time-utils';
import { TimetableEntry } from '@/lib/timetable-data';

// ─── IST-aware helpers ────────────────────────────────────────────────────────

function getISTNow(): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 5.5 * 60 * 60 * 1000);
}

function getISTDayOfWeek(): number {
  return getISTNow().getDay();
}

function formatDateIST(d: Date): string {
  // Use the IST date for display
  const ist = getISTNow();
  return ist.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

// ─── Quick Stat Card ──────────────────────────────────────────────────────────

function QuickStat({
  icon, label, value, color, sublabel
}: {
  icon: React.ReactNode; label: string; value: string | number;
  color: string; sublabel?: string;
}) {
  return (
    <div className="stat-card hover-lift" style={{ flex: 1, minWidth: 0 }}>
      <div style={{
        width: 36, height: 36, borderRadius: 10,
        background: color + '18', display: 'flex', alignItems: 'center',
        justifyContent: 'center', marginBottom: 4,
      }}>
        <div style={{ color }}>{icon}</div>
      </div>
      <div className="stat-card-value" style={{ color }}>{value}</div>
      <div className="stat-card-label">{label}</div>
      {sublabel && (
        <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>{sublabel}</div>
      )}
    </div>
  );
}

// ─── Sync Status ──────────────────────────────────────────────────────────────

function SyncBadge({ isSyncing, lastSynced }: { isSyncing: boolean; lastSynced: string | null }) {
  const [isOnline, setIsOnline] = useState(true);
  useEffect(() => {
    setIsOnline(navigator.onLine);
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 5,
      padding: '5px 10px', borderRadius: 20,
      background: 'var(--bg-surface)', border: '1px solid var(--border)',
      fontSize: 11, fontWeight: 600,
    }}>
      {!isOnline ? (
        <><CloudOff size={12} style={{ color: '#6B7280' }} /><span style={{ color: '#6B7280' }}>Offline</span></>
      ) : isSyncing ? (
        <><div className="sync-dot sync-dot-syncing" /><span style={{ color: '#F59E0B' }}>Syncing…</span></>
      ) : (
        <><Cloud size={12} style={{ color: '#10B981' }} /><span style={{ color: '#10B981' }}>Synced{lastSynced ? ` ${lastSynced}` : ''}</span></>
      )}
    </div>
  );
}

// ─── Daily Progress Ring ──────────────────────────────────────────────────────

function DayProgressRing({ percent }: { percent: number }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ - (percent / 100) * circ;
  return (
    <div style={{ position: 'relative', width: 56, height: 56, flexShrink: 0 }}>
      <svg width="56" height="56" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="28" cy="28" r={r} fill="none" stroke="var(--border)" strokeWidth="4" />
        <circle
          cx="28" cy="28" r={r} fill="none"
          stroke="var(--accent)" strokeWidth="4"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.4,0,0.2,1)' }}
        />
      </svg>
      <div style={{
        position: 'absolute', inset: 0, display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        fontSize: 11, fontWeight: 800, color: 'var(--accent)',
      }}>
        {Math.round(percent)}%
      </div>
    </div>
  );
}

// ─── Notification Permission Card ─────────────────────────────────────────────

function NotificationCard({ onEnable, onDismiss }: { onEnable: () => void; onDismiss: () => void }) {
  return (
    <div
      className="animate-fade-up notif-card-in"
      style={{
        marginBottom: 16, borderRadius: 'var(--radius-lg)',
        background: 'linear-gradient(135deg, rgba(var(--accent-rgb),0.12), rgba(168,85,247,0.08))',
        border: '1px solid rgba(var(--accent-rgb),0.2)',
        padding: '16px 18px',
        display: 'flex', alignItems: 'center', gap: 14,
      }}
    >
      {/* Bell sticker */}
      <div className="bell-ring" style={{ fontSize: 32, flexShrink: 0 }}>🔔</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 3 }}>
          Enable class reminders
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>
          Get notified {15} min before each class, even when the app is closed.
        </div>
        <button
          id="enable-notifications-btn"
          onClick={onEnable}
          style={{
            marginTop: 10, padding: '7px 16px',
            background: 'var(--accent)', color: 'white',
            border: 'none', borderRadius: 'var(--radius-pill)',
            fontSize: 12, fontWeight: 700, cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(var(--accent-rgb),0.35)',
          }}
        >
          ✨ Enable Reminders
        </button>
      </div>
      <button
        onClick={onDismiss}
        style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--text-tertiary)', padding: 4, flexShrink: 0,
          lineHeight: 1, fontSize: 16,
        }}
        aria-label="Dismiss notification prompt"
      >
        <X size={16} />
      </button>
    </div>
  );
}

// ─── Weekend / Sunday Banner ──────────────────────────────────────────────────

function WeekendBanner({ name }: { name: string }) {
  const ist = getISTNow();
  const isActuallySunday = ist.getDay() === 0;
  const isSaturday = ist.getDay() === 6;

  const stickers = isActuallySunday
    ? ['😴', '🌟', '🎮', '📚', '☕']
    : ['🎉', '🌤️', '⚡', '🎵', '🏃'];

  return (
    <div className="weekend-banner animate-fade-up" style={{ marginBottom: 20 }}>
      {/* Floating sticker cluster */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {stickers.map((s, i) => (
          <span
            key={i}
            className="sticker sticker-md"
            style={{
              animationDelay: `${i * 0.1}s`,
              animation: `sticker-pop 0.4s ${i * 0.1}s cubic-bezier(0.34,1.56,0.64,1) both, float-gentle ${2.5 + i * 0.3}s ${i * 0.1 + 0.5}s ease-in-out infinite`,
            }}
          >
            {s}
          </span>
        ))}
      </div>
      <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
        {isActuallySunday ? `Rest day, ${name}! 😴` : `Saturday vibes, ${name}! 🎉`}
      </div>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
        {isActuallySunday
          ? 'No classes today — recharge, relax & prepare for the week ahead.'
          : 'Labs day — check your schedule for any Saturday sessions.'}
      </div>
      {isActuallySunday && (
        <div style={{
          marginTop: 12, padding: '8px 16px',
          background: 'rgba(var(--accent-rgb),0.1)', borderRadius: 'var(--radius-pill)',
          fontSize: 12, fontWeight: 600, color: 'var(--accent)',
          display: 'inline-flex', alignItems: 'center', gap: 6,
        }}>
          📅 Next classes: Monday
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const { data, isLoaded, completeTask, isSyncing, lastSynced, updateSettings } = useApp();
  const [now, setNow] = useState(new Date());
  const [showNotifCard, setShowNotifCard] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  // Check if we should show notification card
  useEffect(() => {
    if (!isLoaded) return;
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) return;
    const perm = data.settings.notificationsPermission ?? 'default';
    if (Notification.permission === 'granted') return;
    if (perm === 'dismissed') return;
    if (perm === 'denied') return;
    setShowNotifCard(true);
  }, [isLoaded, data.settings.notificationsPermission]);

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) return;
    const result = await Notification.requestPermission();
    updateSettings({ notificationsPermission: result as 'granted' | 'denied' | 'default' });
    setShowNotifCard(false);
    if (result === 'granted') {
      new Notification('🔔 ClassFlow Reminders Active!', {
        body: "You'll get a heads-up before each class. 🎓",
        icon: '/icon-192.png',
      });
    }
  };

  const handleDismissNotif = () => {
    updateSettings({ notificationsPermission: 'dismissed' });
    setShowNotifCard(false);
  };

  // IST-aware day
  const istDayOfWeek = getISTDayOfWeek();
  const isSunday = istDayOfWeek === 0;

  const todayClasses: TimetableEntry[] = useMemo(() => {
    if (!isLoaded) return [];
    // On Sunday, return empty (no classes)
    if (isSunday) return [];
    // Use IST day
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
    const diff = start - nowMin;
    return diff > 0 ? diff : 0;
  }, [nextClass, currentClass]);

  const greeting = getGreeting();
  const dateStr = formatDateIST(now); // IST-aware date
  const firstName = data.settings.name?.split(' ')[0] || 'Student';

  const practiceTasks = data.tasks.filter(t => t.category === 'practice');
  const maxStreak = practiceTasks.reduce((max, t) => Math.max(max, t.streakCount ?? 0), 0);
  const todayPractice = practiceTasks.filter(t => t.status === 'pending').length;

  const pendingAcademic = data.tasks.filter(t => t.status === 'pending' && t.category === 'academic').length;
  const completedToday = data.tasks.filter(t => {
    if (t.status !== 'completed' || !t.completedAt) return false;
    return new Date(t.completedAt).toDateString() === new Date().toDateString();
  }).length;

  // Day progress (% of working day passed, 8AM–6PM)
  const dayProgress = useMemo(() => {
    const nowMin = getCurrentTimeMinutes();
    const start = 8 * 60;
    const end = 18 * 60;
    return Math.max(0, Math.min(100, ((nowMin - start) / (end - start)) * 100));
  }, []);

  const classesAttended = data.attendance.filter(a => {
    const today = new Date().toISOString().split('T')[0];
    return a.date === today && a.status === 'present';
  }).length;

  if (!isLoaded) {
    return (
      <div className="screen">
        <div className="shimmer" style={{ height: 28, width: '55%', marginBottom: 8 }} />
        <div className="shimmer" style={{ height: 16, width: '35%', marginBottom: 28 }} />
        <div className="shimmer" style={{ height: 120, marginBottom: 20 }} />
        <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
          <div className="shimmer" style={{ flex: 1, height: 90 }} />
          <div className="shimmer" style={{ flex: 1, height: 90 }} />
          <div className="shimmer" style={{ flex: 1, height: 90 }} />
        </div>
        <div className="shimmer" style={{ height: 200 }} />
      </div>
    );
  }

  return (
    <div className="screen">

      {/* ─── Header ─── */}
      <div className="animate-fade-up" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{
            fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2,
            color: 'var(--text-primary)',
          }}>
            {greeting}, {firstName} 👋
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4, fontWeight: 500 }}>
            {dateStr}
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <Link href="/profile" aria-label="Profile" style={{
            width: 42, height: 42, borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--accent), #A855F7)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16, fontWeight: 800, color: 'white', textDecoration: 'none',
            boxShadow: '0 4px 12px rgba(var(--accent-rgb), 0.35)',
            flexShrink: 0,
          }}>
            {firstName.charAt(0).toUpperCase()}
          </Link>
          <SyncBadge isSyncing={isSyncing} lastSynced={lastSynced} />
        </div>
      </div>

      {/* ─── Notification Permission Card ─── */}
      {showNotifCard && (
        <NotificationCard onEnable={handleEnableNotifications} onDismiss={handleDismissNotif} />
      )}

      {/* ─── Academic Countdown ─── */}
      <div className="animate-fade-up" style={{ marginBottom: 16 }}>
        <CountdownBanner />
      </div>

      {/* ─── Sunday / Weekend Banner ─── */}
      {isSunday && <WeekendBanner name={firstName} />}

      {/* ─── Day Progress Banner (non-Sunday only) ─── */}
      {!isSunday && (
        <div className="animate-fade-up card-gradient" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <DayProgressRing percent={dayProgress} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                Day Progress
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                {todayClasses.length} classes today · {completedToday} tasks done
              </div>
              {maxStreak > 0 && (
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  marginTop: 6, padding: '2px 8px',
                  background: '#FEF3C720', border: '1px solid #FCD34D40',
                  borderRadius: 20, fontSize: 11, fontWeight: 700, color: '#D97706',
                }}>
                  🔥 {maxStreak}-day streak
                </div>
              )}
            </div>
            {/* Notification bell icon with status */}
            {typeof window !== 'undefined' && 'Notification' in window && (
              <div
                style={{
                  width: 36, height: 36, borderRadius: 10,
                  background: Notification.permission === 'granted'
                    ? '#10B98115' : 'var(--bg-base)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, cursor: 'pointer',
                  border: '1px solid var(--border)',
                }}
                title={Notification.permission === 'granted' ? 'Reminders ON' : 'Reminders OFF'}
                onClick={() => {
                  if (Notification.permission !== 'granted') setShowNotifCard(true);
                }}
              >
                {Notification.permission === 'granted'
                  ? <Bell size={16} color="#10B981" />
                  : <BellOff size={16} color="var(--text-tertiary)" />}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Quick Stats ─── */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        <QuickStat
          icon={<BookOpen size={16} />}
          label="Classes"
          value={isSunday ? '—' : todayClasses.length}
          color="#7C3AED"
          sublabel={isSunday ? 'Sunday' : 'today'}
        />
        <QuickStat
          icon={<CheckSquare size={16} />}
          label="Pending"
          value={pendingAcademic}
          color={pendingAcademic > 3 ? '#EF4444' : '#F59E0B'}
          sublabel="tasks"
        />
        <QuickStat
          icon={<Flame size={16} />}
          label="Streak"
          value={maxStreak > 0 ? `${maxStreak}d` : '—'}
          color="#F59E0B"
          sublabel="practice"
        />
        <QuickStat
          icon={<TrendingUp size={16} />}
          label="Exams"
          value={data.exams.length}
          color="#10B981"
          sublabel="tracked"
        />
      </div>

      {/* ─── Practice Tasks Stripe ─── */}
      {todayPractice > 0 && (
        <Link href="/tasks" style={{ textDecoration: 'none', display: 'block', marginBottom: 16 }}>
          <div className="animate-fade-up card-glass-premium press-scale" style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px',
          }}>
            <div className="sticker sticker-md" style={{ flexShrink: 0 }}>💪</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                {todayPractice} practice task{todayPractice > 1 ? 's' : ''} pending
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                {maxStreak > 0 ? `🔥 ${maxStreak}-day streak — keep it up!` : 'Build your daily habit'}
              </div>
            </div>
            <ChevronRight size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          </div>
        </Link>
      )}

      {/* ─── Next Class Hero ─── */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <NextClassCard nextClass={nextClass} currentClass={currentClass} />
      </div>

      {/* ─── AI Insight ─── */}
      {(freePeriodMinutes >= 20 || !data.settings.aiApiKey) && (
        <div className="animate-fade-up" style={{ marginBottom: 24 }}>
          <AIInsightCard
            nextClass={nextClass}
            freePeriodMinutes={freePeriodMinutes}
            hasApiKey={!!data.settings.aiApiKey}
          />
        </div>
      )}

      {/* ─── Today's Schedule (non-Sunday) ─── */}
      {!isSunday && (
        <div style={{ marginBottom: 28 }}>
          <div className="section-header" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                width: 3, height: 16, borderRadius: 2,
                background: 'linear-gradient(180deg, var(--accent), #A855F7)',
              }} />
              <span className="section-title">Today&apos;s Schedule</span>
            </div>
            <Link href="/schedule" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', textDecoration: 'none' }}>
              Full week →
            </Link>
          </div>
          <TodayTimeline classes={todayClasses} currentClass={currentClass} />
        </div>
      )}

      {/* ─── Tasks ─── */}
      <div style={{ marginBottom: 28 }}>
        <TasksWidget tasks={data.tasks} onComplete={completeTask} />
      </div>

      {/* ─── Upcoming Exams ─── */}
      {data.exams.length > 0 && (
        <div style={{ marginBottom: 32 }}>
          <div className="section-header" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                width: 3, height: 16, borderRadius: 2,
                background: 'linear-gradient(180deg, #EF4444, #F59E0B)',
              }} />
              <span className="section-title">Upcoming Exams</span>
            </div>
            <Link href="/schedule" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', textDecoration: 'none' }}>
              View all →
            </Link>
          </div>
          <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.exams
              .filter(e => new Date(e.date) >= new Date())
              .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
              .slice(0, 3)
              .map((exam) => {
                const sub = SUBJECTS[exam.subjectId];
                const days = Math.ceil((new Date(exam.date).getTime() - Date.now()) / 86400000);
                const urgent = days <= 3;
                return (
                  <div key={exam.id} className="animate-fade-up hover-lift" style={{
                    display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px',
                    background: urgent ? '#EF444408' : 'var(--bg-surface)',
                    border: `1px solid ${urgent ? '#EF444430' : 'var(--border)'}`,
                    borderRadius: 'var(--radius-md)',
                  }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: 12,
                      background: (sub?.colorHex ?? '#7C3AED') + '20',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 20, flexShrink: 0,
                    }}>
                      {sub?.icon ?? '📝'}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>
                        {exam.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                        {sub?.shortName ?? exam.subjectId}
                        {exam.time ? ` · ${exam.time}` : ''}
                      </div>
                      <div style={{ marginTop: 6 }}>
                        <div style={{ height: 3, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%', width: `${exam.preparationPercent}%`,
                            background: `linear-gradient(90deg, var(--accent), #A855F7)`,
                            borderRadius: 2, transition: 'width 0.6s ease',
                          }} />
                        </div>
                      </div>
                    </div>
                    <div style={{
                      textAlign: 'right', fontSize: 13, fontWeight: 800,
                      color: urgent ? '#EF4444' : days <= 7 ? '#F59E0B' : 'var(--text-secondary)',
                      flexShrink: 0,
                    }}>
                      {days <= 0 ? 'Today!' : days === 1 ? 'Tomorrow' : `${days}d`}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ─── Quick Links ─── */}
      <div className="animate-fade-up" style={{ marginBottom: 32 }}>
        <div className="section-header" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 3, height: 16, borderRadius: 2, background: 'linear-gradient(180deg, #10B981, #0EA5E9)' }} />
            <span className="section-title">Quick Access</span>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[
            { href: '/faculty',    emoji: '👥', label: 'Faculty',    sub: 'Availability', color: '#7C3AED' },
            { href: '/attendance', emoji: '📊', label: 'Attendance', sub: 'Track classes', color: '#10B981' },
            { href: '/notes',      emoji: '📒', label: 'Notes',      sub: `${data.notes.length} saved`, color: '#2563EB' },
            { href: '/focus',      emoji: '⏱️', label: 'Focus',      sub: 'Pomodoro timer', color: '#F59E0B' },
          ].map(item => (
            <Link key={item.href} href={item.href} style={{ textDecoration: 'none' }}>
              <div className="hover-lift press-scale" style={{
                padding: '16px', background: 'var(--bg-surface)',
                border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
                display: 'flex', gap: 12, alignItems: 'center',
              }}>
                <div className="sticker sticker-md" style={{ flexShrink: 0, background: item.color + '15', borderRadius: 12, width: 40, height: 40 }}>
                  {item.emoji}
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{item.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{item.sub}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div style={{ height: 8 }} />
    </div>
  );
}
