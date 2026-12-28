'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Home,
  CalendarDays,
  CheckSquare,
  FileText,
  BookOpen,
  Users,
  BarChart3,
  User,
  Sun,
  Moon,
  Flame,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import {
  getDaysUntil,
  getTodayClasses,
  getCurrentTimeMinutes,
  timeToMinutes,
} from '@/lib/time-utils';

const DESKTOP_NAV = [
  { href: '/home', label: 'Home', icon: Home },
  { href: '/schedule', label: 'Schedule', icon: CalendarDays },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/question-papers', label: 'Papers', icon: FileText },
  { href: '/notes', label: 'Notes', icon: BookOpen },
  { href: '/faculty', label: 'Faculty', icon: Users },
  { href: '/attendance', label: 'Attendance', icon: BarChart3 },
];

const MOBILE_NAV = [
  { href: '/home', icon: Home, label: 'Home' },
  { href: '/schedule', icon: CalendarDays, label: 'Schedule' },
  { href: '/tasks', icon: CheckSquare, label: 'Tasks' },
  { href: '/question-papers', icon: FileText, label: 'Papers' },
  { href: '/notes', icon: BookOpen, label: 'Notes' },
  { href: '/profile', icon: User, label: 'Profile' },
];

export function BottomNav() {
  const pathname = usePathname();
  const { data, updateSettings } = useApp();

  const overdueBadge = data.tasks.filter(t => {
    if (t.status !== 'pending' || !t.dueDate) return false;
    return getDaysUntil(new Date(t.dueDate + 'T00:00:00')) < 0;
  }).length;

  const maxStreak = data.tasks
    .filter(t => t.category === 'practice')
    .reduce((max, t) => Math.max(max, t.streakCount ?? 0), 0);

  const nowMin = getCurrentTimeMinutes();
  const todayDay = new Date().getDay();
  const classAlertBadge =
    todayDay !== 0 &&
    getTodayClasses(data.timetable).some(cls => {
      const start = timeToMinutes(cls.startTime);
      return start > nowMin && start - nowMin <= 30;
    });

  const [resolvedDark, setResolvedDark] = useState(false);

  useEffect(() => {
    const sync = () => {
      const themeAttr = document.documentElement.getAttribute('data-theme');
      setResolvedDark(themeAttr === 'dark' || themeAttr === 'amoled');
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, [data.settings.theme]);

  const toggleTheme = () => {
    updateSettings({ theme: resolvedDark ? 'light' : 'dark' });
  };

  const firstName = data.settings.name?.split(' ')[0] || 'Student';

  return (
    <>
      {/* ─── Desktop Floating Pill Navbar (>= 1024px) ─── */}
      <header className="desktop-topbar" role="banner">
        {/* Brand with 3D Blue Mascot Avatar */}
        <Link
          href="/home"
          prefetch={false}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 9,
            textDecoration: 'none',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 100%)',
              display: 'inline-flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              overflow: 'hidden',
              border: '2px solid #FFFFFF',
              boxShadow: '0 6px 14px rgba(29, 92, 229, 0.28)',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/characters/ai-buddy.webp"
              alt="ClassFlow Buddy"
              style={{ width: 34, height: 34, objectFit: 'contain', transform: 'translateY(2px)' }}
            />
          </span>
          <span
            className="font-display"
            style={{
              fontWeight: 700,
              fontSize: 17,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
            }}
          >
            ClassFlow
          </span>
        </Link>

        {/* Centered Pill Navigation */}
        <nav
          aria-label="Primary navigation"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 3,
          }}
        >
          {DESKTOP_NAV.map(({ href, label }) => {
            const active =
              pathname === href || (href !== '/home' && pathname.startsWith(href + '/'));
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                style={{
                  position: 'relative',
                  padding: '8px 14px',
                  borderRadius: 999,
                  fontFamily: 'var(--font-display)',
                  fontSize: 13.5,
                  fontWeight: active ? 600 : 500,
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  whiteSpace: 'nowrap',
                  transition: 'color 0.18s ease',
                }}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 999,
                      background: 'linear-gradient(135deg, #2D74FF 0%, #1D5CE5 100%)',
                      zIndex: 0,
                      boxShadow: '0 6px 16px rgba(29, 92, 229, 0.34)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                {href === '/tasks' && overdueBadge > 0 && (
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      minWidth: 17,
                      height: 17,
                      padding: '0 4px',
                      borderRadius: 999,
                      background: '#EF4444',
                      color: '#fff',
                      fontSize: 10,
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {overdueBadge > 9 ? '9+' : overdueBadge}
                  </span>
                )}
                {href === '/schedule' && classAlertBadge && (
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: '#FACC15',
                    }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {/* Golden Streak Pill (Kidtopia coin pill inspired) */}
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
              boxShadow: '0 4px 12px rgba(245, 158, 11, 0.28)',
            }}
          >
            <Flame size={13} fill="#EA580C" color="#EA580C" />
            <span>{maxStreak}d</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={resolvedDark ? 'Light mode' : 'Dark mode'}
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              border: '1.5px solid var(--border)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform 0.2s ease',
            }}
          >
            {resolvedDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <Link
            href="/profile"
            prefetch={false}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '4px 13px 4px 4px',
              borderRadius: 999,
              background: 'linear-gradient(135deg, #2D74FF 0%, #1D5CE5 100%)',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontFamily: 'var(--font-display)',
              fontSize: 13,
              fontWeight: 600,
              boxShadow: '0 6px 16px rgba(29, 92, 229, 0.28)',
            }}
          >
            <span
              style={{
                width: 30,
                height: 30,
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
                src="/characters/hero.webp"
                alt=""
                style={{ width: 28, height: 28, objectFit: 'contain', objectPosition: 'top' }}
              />
            </span>
            <span>{firstName}</span>
          </Link>
        </div>
      </header>

      {/* ─── Mobile / Tablet Floating Royal Cobalt Dock (< 1024px) ─── */}
      <div className="mobile-dock-wrap">
        <nav className="mobile-dock" aria-label="Main navigation">
          {MOBILE_NAV.map(({ href, icon: Icon, label }) => {
            const active =
              pathname === href || (href !== '/home' && pathname.startsWith(href + '/'));
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                prefetch={false}
                style={{
                  position: 'relative',
                  flex: 1,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  borderRadius: 21,
                  textDecoration: 'none',
                  color: active ? '#1D5CE5' : 'rgba(239, 246, 255, 0.80)',
                  transition: 'color 0.2s ease',
                }}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-active"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 2,
                      borderRadius: 20,
                      background: '#FFFFFF',
                      zIndex: 0,
                      boxShadow: '0 6px 16px rgba(9, 28, 86, 0.22)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, display: 'flex' }}>
                  <Icon size={19} strokeWidth={active ? 2.5 : 2} />
                  {href === '/tasks' && overdueBadge > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: -7,
                        minWidth: 15,
                        height: 15,
                        padding: '0 3px',
                        borderRadius: 999,
                        background: '#EF4444',
                        color: '#fff',
                        fontSize: 8.5,
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1.5px solid #FFFFFF',
                      }}
                    >
                      {overdueBadge > 9 ? '9+' : overdueBadge}
                    </span>
                  )}
                  {href === '/schedule' && classAlertBadge && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -2,
                        right: -4,
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: '#FACC15',
                        border: '1.5px solid #FFFFFF',
                      }}
                    />
                  )}
                </span>
                <span
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    fontFamily: 'var(--font-display)',
                    fontSize: 9.5,
                    fontWeight: active ? 700 : 500,
                    letterSpacing: '0.01em',
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
