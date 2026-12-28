'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';

interface ArcCardItem {
  href: string;
  title: string;
  meta: string;
  mascot: string;
  bg: string;
  fg: string;
  chipBg: string;
  chipFg: string;
}

const ARC_ITEMS: ArcCardItem[] = [
  {
    href: '/faculty',
    title: 'Faculty',
    meta: 'Live slots',
    mascot: '/characters/faculty.webp',
    bg: 'linear-gradient(155deg, #DBEAFE 0%, #93C5FD 100%)',
    fg: '#102A63',
    chipBg: 'rgba(255,255,255,0.88)',
    chipFg: '#1D4ED8',
  },
  {
    href: '/schedule',
    title: 'Schedule',
    meta: 'Timetable',
    mascot: '/characters/hero.webp',
    bg: 'linear-gradient(155deg, #2B6FF7 0%, #1644B8 100%)',
    fg: '#FFFFFF',
    chipBg: 'rgba(255,255,255,0.22)',
    chipFg: '#FFFFFF',
  },
  {
    href: '/question-papers',
    title: 'Papers',
    meta: 'SIT Archive',
    mascot: '/characters/study.webp',
    bg: 'linear-gradient(155deg, #FDBA74 0%, #FB923C 100%)',
    fg: '#FFFFFF',
    chipBg: 'rgba(255,255,255,0.28)',
    chipFg: '#FFFFFF',
  },
  {
    href: '/tasks',
    title: 'Tasks',
    meta: 'Streaks',
    mascot: '/characters/streak.webp',
    bg: 'linear-gradient(155deg, #FEF08A 0%, #FACC15 100%)',
    fg: '#422006',
    chipBg: 'rgba(255,255,255,0.76)',
    chipFg: '#92400E',
  },
  {
    href: '/focus',
    title: 'Focus',
    meta: 'Timer',
    mascot: '/characters/focus.webp',
    bg: 'linear-gradient(155deg, #A7F3D0 0%, #34D399 100%)',
    fg: '#064E3B',
    chipBg: 'rgba(255,255,255,0.78)',
    chipFg: '#065F46',
  },
  {
    href: '/notes',
    title: 'Notes',
    meta: 'Saved',
    mascot: '/characters/calm.webp',
    bg: 'linear-gradient(155deg, #E0E7FF 0%, #C7D2FE 100%)',
    fg: '#1E1B4B',
    chipBg: 'rgba(255,255,255,0.86)',
    chipFg: '#4338CA',
  },
];

export function FeatureArcStrip({
  counts,
}: {
  counts: { tasks: number; notes: number; classes: number };
}) {
  return (
    <section aria-label="Campus modules">
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          padding: '0 4px',
          marginBottom: -4,
        }}
      >
        <h2
          className="font-display"
          style={{
            fontSize: 19,
            fontWeight: 700,
            color: 'var(--text-primary)',
            letterSpacing: '-0.015em',
          }}
        >
          Explore Spaces
        </h2>
        <Link
          href="/attendance"
          prefetch={false}
          style={{
            fontSize: 12.5,
            fontWeight: 700,
            color: 'var(--accent)',
            textDecoration: 'none',
          }}
        >
          Attendance →
        </Link>
      </div>

      <div className="arc-strip">
        {ARC_ITEMS.map((item, idx) => {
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
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.36,
                delay: idx * 0.045,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="arc-card-shell"
            >
              <Link
                href={item.href}
                prefetch={false}
                className="arc-card"
                style={{
                  background: item.bg,
                  color: item.fg,
                }}
              >
                {/* Pop-out 3D mascot rising above the card edge */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.mascot}
                  alt=""
                  aria-hidden="true"
                  className="arc-card-popout"
                  draggable={false}
                  style={
                    item.href === '/notes'
                      ? { height: 78, top: -24 }
                      : undefined
                  }
                />

                {/* Top tiny arrow badge */}
                <span
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: item.chipBg,
                    color: item.chipFg,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 4,
                  }}
                >
                  <ArrowUpRight size={13} strokeWidth={2.6} />
                </span>

                <div style={{ position: 'relative', zIndex: 4, textAlign: 'center' }}>
                  <div
                    className="font-display"
                    style={{
                      fontSize: 15.5,
                      fontWeight: 700,
                      letterSpacing: '-0.015em',
                      lineHeight: 1.15,
                    }}
                  >
                    {item.title}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      opacity: 0.82,
                      marginTop: 2,
                    }}
                  >
                    {dynamicMeta}
                  </div>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
