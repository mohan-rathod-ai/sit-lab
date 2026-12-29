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
  Sparkles,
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
  { href: '/buddy', label: 'Buddy AI', icon: Sparkles },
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

  const overdueBadge = data.tasks.filter((t) => {
    if (t.status !== 'pending' || !t.dueDate) return false;
    return getDaysUntil(new Date(t.dueDate + 'T00:00:00')) < 0;
  }).length;

  const maxStreak = data.tasks
    .filter((t) => t.category === 'practice')
    .reduce((max, t) => Math.max(max, t.streakCount ?? 0), 0);

  const nowMin = getCurrentTimeMinutes();
  const todayDay = new Date().getDay();
  const classAlertBadge =
    todayDay !== 0 &&
    getTodayClasses(data.timetable).some((cls) => {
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
      {/* ─── Desktop Top Navbar (>= 1024px) ─── */}
      <header className="desktop-topbar" role="banner" style={{ height: 58 }}>
        <Link
          href="/home"
          prefetch={false}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            textDecoration: 'none',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 100%)',
              display: 'inline-flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              overflow: 'hidden',
              border: '2px solid #FFFFFF',
              boxShadow: '0 4px 10px rgba(29, 92, 229, 0.25)',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/characters/ai-buddy.webp"
              alt="Buddy AI"
              style={{ width: 31, height: 31, objectFit: 'contain', transform: 'translateY(2px)' }}
            />
          </span>
          <span
            className="font-display"
            style={{
              fontWeight: 700,
              fontSize: 16,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
            }}
          >
            SIT Lab
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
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
                  padding: '7px 13px',
                  minHeight: 38,
                  borderRadius: 999,
                  fontFamily: 'var(--font-display)',
                  fontSize: 13,
                  fontWeight: active ? 600 : 500,
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  whiteSpace: 'nowrap',
                  transition: 'color 0.16s ease',
                }}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-active"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 999,
                      background: 'linear-gradient(135deg, #2D74FF 0%, #1D5CE5 100%)',
                      zIndex: 0,
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                {href === '/tasks' && overdueBadge > 0 && (
                  <span
                    className="tabular-nums"
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      minWidth: 16,
                      height: 16,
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
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: '#FACC15',
                    }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <Link
            href="/tasks"
            prefetch={false}
            className="tabular-nums"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '6px 11px',
              borderRadius: 999,
              background: '#FEF08A',
              color: '#422006',
              fontFamily: 'var(--font-display)',
              fontSize: 12,
              fontWeight: 700,
              textDecoration: 'none',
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
              width: 36,
              height: 36,
              borderRadius: '50%',
              border: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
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
              gap: 7,
              padding: '3px 12px 3px 3px',
              borderRadius: 999,
              background: 'linear-gradient(135deg, #2D74FF 0%, #1D5CE5 100%)',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontFamily: 'var(--font-display)',
              fontSize: 12.5,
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
                src="/characters/hero.webp"
                alt=""
                style={{ width: 26, height: 26, objectFit: 'contain', objectPosition: 'top' }}
              />
            </span>
            <span>{firstName}</span>
          </Link>
        </div>
      </header>

      {/* ─── Mobile / Tablet Compact 66px Bottom Bar (< 1024px) ─── */}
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
                aria-current={active ? 'page' : undefined}
                prefetch={false}
                style={{
                  position: 'relative',
                  flex: 1,
                  minWidth: 0,
                  minHeight: 48,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                  borderRadius: 14,
                  textDecoration: 'none',
                  color: active ? '#1D5CE5' : 'rgba(239, 246, 255, 0.86)',
                  transition: 'color 0.16s ease',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-active"
                    transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                    style={{
                      position: 'absolute',
                      inset: '3px 2px',
                      borderRadius: 13,
                      background: '#FFFFFF',
                      zIndex: 0,
                      boxShadow: '0 3px 10px rgba(9, 28, 86, 0.2)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, display: 'flex' }}>
                  <Icon size={19} strokeWidth={active ? 2.25 : 1.9} />
                  {href === '/tasks' && overdueBadge > 0 && (
                    <span
                      className="tabular-nums"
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
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: '#FACC15',
                        border: '1.5px solid #1D5CE5',
                      }}
                    />
                  )}
                </span>
                <span
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    fontFamily: 'var(--font-display)',
                    fontSize: 10,
                    fontWeight: active ? 700 : 500,
                    letterSpacing: '0.005em',
                    lineHeight: 1.1,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%',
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
