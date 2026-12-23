'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  FileText,
  Timer,
  Users,
} from 'lucide-react';

interface ArcCardItem {
  href: string;
  title: string;
  meta: string;
  badge: string;
  icon: React.ElementType;
  bg: string;
  fg: string;
  accent: string;
  tilt: number;
  offsetY: number;
}

const ARC_ITEMS: ArcCardItem[] = [
  {
    href: '/faculty',
    title: 'Faculty',
    meta: 'Live slots',
    badge: 'NOW',
    icon: Users,
    bg: 'linear-gradient(155deg, #6D28D9 0%, #4C1D95 100%)',
    fg: '#FFFFFF',
    accent: '#FDE047',
    tilt: -3.5,
    offsetY: 14,
  },
  {
    href: '/schedule',
    title: 'Schedule',
    meta: 'Timetable',
    badge: 'WEEK',
    icon: CalendarDays,
    bg: 'linear-gradient(155deg, #1677FF 0%, #0A4DC4 100%)',
    fg: '#FFFFFF',
    accent: '#C8FF3E',
    tilt: -2,
    offsetY: 5,
  },
  {
    href: '/question-papers',
    title: 'Question Papers',
    meta: 'SIT Archive',
    badge: 'PDF',
    icon: FileText,
    bg: 'linear-gradient(160deg, #0C110E 0%, #112A1C 100%)',
    fg: '#FFFFFF',
    accent: '#C8FF3E',
    tilt: 0,
    offsetY: -4,
  },
  {
    href: '/tasks',
    title: 'Tasks',
    meta: 'Streaks',
    badge: 'TODO',
    icon: CheckSquare,
    bg: 'linear-gradient(155deg, #C8FF3E 0%, #A3E635 100%)',
    fg: '#0A0E0C',
    accent: '#0A0E0C',
    tilt: 2,
    offsetY: 5,
  },
  {
    href: '/notes',
    title: 'Notes',
    meta: 'Saved',
    badge: 'DOCS',
    icon: BookOpen,
    bg: 'linear-gradient(155deg, #FFFFFF 0%, #EEF3ED 100%)',
    fg: '#0B0F0D',
    accent: '#0DA352',
    tilt: 3.5,
    offsetY: 14,
  },
  {
    href: '/attendance',
    title: 'Attendance',
    meta: 'Tracker',
    badge: '75%+',
    icon: BarChart3,
    bg: 'linear-gradient(155deg, #0DA352 0%, #066C36 100%)',
    fg: '#FFFFFF',
    accent: '#C8FF3E',
    tilt: 4.5,
    offsetY: 22,
  },
  {
    href: '/focus',
    title: 'Focus',
    meta: 'Pomodoro',
    badge: '25M',
    icon: Timer,
    bg: 'linear-gradient(155deg, #F97316 0%, #C2410C 100%)',
    fg: '#FFFFFF',
    accent: '#FFFFFF',
    tilt: 5.5,
    offsetY: 28,
  },
];

export function FeatureArcStrip({
  counts,
}: {
  counts: { tasks: number; notes: number; classes: number };
}) {
  return (
    <section aria-label="Campus modules" className="arc-strip">
      {ARC_ITEMS.map((item, idx) => {
        const Icon = item.icon;
        const isLightCard = item.fg === '#0A0E0C' || item.fg === '#0B0F0D';
        const dynamicMeta =
          item.href === '/tasks'
            ? `${counts.tasks} pending`
            : item.href === '/notes'
              ? `${counts.notes} saved`
              : item.href === '/schedule'
                ? `${counts.classes} today`
                : item.meta;

        return (
          <motion.div
            key={item.href}
            initial={{ opacity: 0, y: 26, rotate: 0 }}
            animate={{ opacity: 1, y: item.offsetY, rotate: item.tilt }}
            whileHover={{ y: item.offsetY - 12, rotate: 0, scale: 1.05, zIndex: 10 }}
            transition={{
              duration: 0.42,
              delay: idx * 0.045,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              flex: '0 0 154px',
              scrollSnapAlign: 'start',
              position: 'relative',
            }}
          >
            <Link
              href={item.href}
              prefetch={false}
              className="arc-card"
              style={{
                background: item.bg,
                color: item.fg,
                width: '100%',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    padding: '3px 8px',
                    borderRadius: 999,
                    background: isLightCard ? 'rgba(10,14,12,0.1)' : 'rgba(255,255,255,0.16)',
                    color: item.fg === '#0A0E0C' ? '#0A0E0C' : item.accent,
                  }}
                >
                  {item.badge}
                </span>
                <ArrowUpRight size={15} style={{ opacity: 0.78 }} />
              </div>

              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  background: isLightCard ? 'rgba(10,14,12,0.08)' : 'rgba(255,255,255,0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={19} strokeWidth={2.2} />
              </div>

              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 15,
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                    lineHeight: 1.15,
                  }}
                >
                  {item.title}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    opacity: 0.76,
                    marginTop: 3,
                    fontWeight: 500,
                  }}
                >
                  {dynamicMeta}
                </div>
              </div>
            </Link>
          </motion.div>
        );
      })}
    </section>
  );
}
