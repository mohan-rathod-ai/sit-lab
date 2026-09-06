'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CalendarDays, CheckSquare, BookOpen, User, GraduationCap, Globe, FileText, BarChart3, Brain, HardDrive } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/home',       icon: Home,          label: 'Home'     },
  { href: '/schedule',   icon: CalendarDays,  label: 'Schedule' },
  { href: '/calendar',   icon: GraduationCap, label: 'Calendar' },
  { href: '/attendance', icon: BarChart3,      label: 'Attend.'  },
  { href: '/tasks',      icon: CheckSquare,   label: 'Tasks'    },
  { href: '/notes',      icon: BookOpen,      label: 'Notes'    },
  { href: '/pdf',        icon: FileText,      label: 'PDF AI'   },
  { href: '/focus',      icon: Brain,         label: 'Focus'    },
  { href: '/drive',      icon: HardDrive,     label: 'Drive'    },
  { href: '/portal',     icon: Globe,         label: 'Portal'   },
  { href: '/profile',    icon: User,          label: 'Profile'  },
];

export function BottomNav() {
  const pathname = usePathname();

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
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        borderTop: '1px solid var(--border)',
        height: 'var(--nav-height)',
        display: 'flex',
        alignItems: 'stretch',
        padding: '0 2px',
        paddingBottom: 'env(safe-area-inset-bottom)',
        overflowX: 'auto',
        scrollbarWidth: 'none' as const,
        WebkitOverflowScrolling: 'touch',
      } as React.CSSProperties}
    >
      <style>{`nav::-webkit-scrollbar { display: none; }`}</style>
      {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
        const active = pathname === href || (href !== '/home' && pathname.startsWith(href + '/'));
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            prefetch={false}
            style={{
              flex: '0 0 auto',
              minWidth: 56,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2px',
              textDecoration: 'none',
              color: active ? 'var(--accent)' : 'var(--text-tertiary)',
              transition: 'color 0.2s ease, transform 0.2s cubic-bezier(0.34,1.56,0.64,1)',
              transform: active ? 'translateY(-2px)' : 'none',
              padding: '0 3px',
              position: 'relative',
            }}
          >
            {active && (
              <div style={{
                position: 'absolute',
                top: 0, left: '50%',
                transform: 'translateX(-50%)',
                width: 20, height: 3,
                borderRadius: '0 0 4px 4px',
                background: 'var(--accent)',
              }} />
            )}
            <span style={{
              padding: '4px 8px',
              borderRadius: 'var(--radius-pill)',
              background: active ? 'var(--accent-light)' : 'transparent',
              transition: 'background 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Icon size={18} strokeWidth={active ? 2.3 : 1.8} />
            </span>
            <span style={{
              fontSize: '8.5px',
              fontWeight: active ? 700 : 500,
              letterSpacing: '0.01em',
              lineHeight: 1,
              whiteSpace: 'nowrap',
            }}>
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
