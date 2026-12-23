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
  const initial = firstName.charAt(0).toUpperCase();

  return (
    <>
      {/* ─── Desktop Floating Top Pill Navbar (>= 1024px) ─── */}
      <header className="desktop-topbar" role="banner">
        {/* Brand mark */}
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
              width: 30,
              height: 30,
              borderRadius: 10,
              background: 'var(--obsidian)',
              color: 'var(--lime)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-condensed)',
              fontWeight: 800,
              fontSize: 16,
              letterSpacing: '-0.02em',
              border: '1px solid rgba(200,255,62,0.35)',
            }}
          >
            CF
          </span>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: 15,
              letterSpacing: '-0.03em',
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
                  padding: '8px 13px',
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: active ? 700 : 550,
                  color: active ? 'var(--lime-ink)' : 'var(--text-secondary)',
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
                      background: 'var(--lime)',
                      zIndex: 0,
                      boxShadow: '0 4px 14px rgba(200, 255, 62, 0.35)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                {href === '/tasks' && overdueBadge > 0 && (
                  <span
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
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: '#F59E0B',
                    }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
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
              transition: 'transform 0.2s ease',
            }}
          >
            {resolvedDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <Link
            href="/profile"
            prefetch={false}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '4px 12px 4px 4px',
              borderRadius: 999,
              background: 'var(--obsidian)',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontSize: 12,
              fontWeight: 650,
              border: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: 'var(--lime)',
                color: 'var(--lime-ink)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 12,
              }}
            >
              {initial}
            </span>
            <span>{firstName}</span>
          </Link>
        </div>
      </header>

      {/* ─── Mobile / Tablet Floating Capsule Dock (< 1024px) ─── */}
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
                  borderRadius: 999,
                  textDecoration: 'none',
                  color: active ? 'var(--lime-ink)' : 'rgba(240, 245, 242, 0.65)',
                  transition: 'color 0.2s ease',
                }}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-active"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    style={{
                      position: 'absolute',
                      inset: 2,
                      borderRadius: 999,
                      background: 'var(--lime)',
                      zIndex: 0,
                      boxShadow: '0 4px 16px rgba(200, 255, 62, 0.35)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, display: 'flex' }}>
                  <Icon size={18} strokeWidth={active ? 2.4 : 1.9} />
                  {href === '/tasks' && overdueBadge > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: -7,
                        minWidth: 14,
                        height: 14,
                        padding: '0 3px',
                        borderRadius: 999,
                        background: '#EF4444',
                        color: '#fff',
                        fontSize: 8,
                        fontWeight: 800,
                        display: 'flex',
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
                        position: 'absolute',
                        top: -2,
                        right: -4,
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: '#F59E0B',
                      }}
                    />
                  )}
                </span>
                <span
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    fontSize: 9,
                    fontWeight: active ? 800 : 500,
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
