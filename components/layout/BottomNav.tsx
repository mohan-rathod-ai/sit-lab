'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CalendarDays, CheckSquare, BookOpen, User } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { getDaysUntil, getTodayClasses, getCurrentTimeMinutes, timeToMinutes } from '@/lib/time-utils';

const NAV_ITEMS = [
  { href: '/home',     icon: Home,         label: 'Home'     },
  { href: '/schedule', icon: CalendarDays,  label: 'Schedule' },
  { href: '/tasks',    icon: CheckSquare,   label: 'Tasks'    },
  { href: '/notes',    icon: BookOpen,      label: 'Notes'    },
  { href: '/profile',  icon: User,          label: 'Profile'  },
];

export function BottomNav() {
  const pathname = usePathname();
  const { data } = useApp();

  // Count overdue tasks for badge
  const overdueBadge = data.tasks.filter(t => {
    if (t.status !== 'pending' || !t.dueDate) return false;
    return getDaysUntil(new Date(t.dueDate + 'T00:00:00')) < 0;
  }).length;

  // Class starting soon badge for Schedule tab (within 30 min, non-Sunday)
  const nowMin = getCurrentTimeMinutes();
  const todayDay = new Date().getDay();
  const classAlertBadge = todayDay !== 0 && getTodayClasses(data.timetable).some(cls => {
    const start = timeToMinutes(cls.startTime);
    return start > nowMin && start - nowMin <= 30;
  });

  return (
    <nav
      aria-label="Main navigation"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        background: 'var(--bg-overlay)',
        backdropFilter: 'blur(28px) saturate(200%)',
        WebkitBackdropFilter: 'blur(28px) saturate(200%)',
        borderTop: '1px solid var(--border)',
        height: 'var(--nav-height)',
        display: 'flex',
        alignItems: 'stretch',
        padding: '0 8px',
        paddingBottom: 'env(safe-area-inset-bottom)',
      } as React.CSSProperties}
    >
      {/* Top accent line */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 1,
        background: 'linear-gradient(90deg, transparent, var(--accent), transparent)',
        opacity: 0.4,
      }} />

      {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
        const active = pathname === href || (href !== '/home' && pathname.startsWith(href + '/'));
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            prefetch={false}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '3px',
              textDecoration: 'none',
              color: active ? 'var(--accent)' : 'var(--text-tertiary)',
              transition: 'color 0.25s ease, transform 0.3s cubic-bezier(0.34,1.56,0.64,1)',
              transform: active ? 'translateY(-3px)' : 'none',
              padding: '4px 0',
              position: 'relative',
            }}
          >
            {/* Active glow indicator pill at top */}
            {active && (
              <div style={{
                position: 'absolute',
                top: 0,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 32,
                height: 3,
                borderRadius: '0 0 6px 6px',
                background: 'var(--accent)',
                boxShadow: '0 2px 8px rgba(var(--accent-rgb), 0.5)',
              }} />
            )}

            {/* Icon container with active background */}
            <div style={{
              width: 44,
              height: 32,
              borderRadius: 12,
              background: active ? 'rgba(var(--accent-rgb), 0.15)' : 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background 0.25s ease',
              position: 'relative',
            }}>
              {/* Pulse ring for active tab */}
              {active && (
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 12,
                  border: '1.5px solid rgba(var(--accent-rgb), 0.3)',
                  animation: 'pulse-glow 2.5s ease-in-out infinite',
                }} />
              )}
              <Icon
                size={20}
                strokeWidth={active ? 2.5 : 1.8}
                style={{ filter: active ? 'drop-shadow(0 0 4px rgba(var(--accent-rgb),0.5))' : 'none' }}
              />
              {/* Overdue badge on Tasks */}
              {href === '/tasks' && overdueBadge > 0 && (
                <div style={{
                  position: 'absolute',
                  top: -2, right: -2,
                  width: overdueBadge > 9 ? 18 : 14,
                  height: 14,
                  borderRadius: 7,
                  background: '#EF4444',
                  color: '#fff',
                  fontSize: 8,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1.5px solid var(--bg-base)',
                  lineHeight: 1,
                }}>
                  {overdueBadge > 9 ? '9+' : overdueBadge}
                </div>
              )}
              {/* Class soon pulse dot on Schedule tab */}
              {href === '/schedule' && classAlertBadge && (
                <div style={{
                  position: 'absolute', top: -2, right: -2,
                  width: 10, height: 10, borderRadius: '50%',
                  background: '#F59E0B',
                  border: '1.5px solid var(--bg-base)',
                  animation: 'pulse-glow 1.5s ease-in-out infinite',
                  boxShadow: '0 0 6px rgba(245,158,11,0.7)',
                }} />
              )}
            </div>

            <span style={{
              fontSize: '9px',
              fontWeight: active ? 800 : 500,
              letterSpacing: '0.01em',
              lineHeight: 1,
              whiteSpace: 'nowrap',
              transition: 'font-weight 0.2s ease',
            }}>
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
