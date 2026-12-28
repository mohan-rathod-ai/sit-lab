'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

export type MascotKey =
  | 'hero'
  | 'ai-buddy'
  | 'study'
  | 'focus'
  | 'calm'
  | 'streak'
  | 'faculty';

const MASCOT_SRC: Record<MascotKey, string> = {
  hero: '/characters/hero.webp',
  'ai-buddy': '/characters/ai-buddy.webp',
  study: '/characters/study.webp',
  focus: '/characters/focus.webp',
  calm: '/characters/calm.webp',
  streak: '/characters/streak.webp',
  faculty: '/characters/faculty.webp',
};

interface MascotBannerProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  mascot?: MascotKey;
  variant?: 'cobalt' | 'sky' | 'indigo' | 'mint';
  actions?: ReactNode;
  badge?: ReactNode;
}

const VARIANT_BG: Record<NonNullable<MascotBannerProps['variant']>, string> = {
  cobalt:
    'radial-gradient(circle at 86% 35%, rgba(96, 165, 250, 0.45), transparent 46%), linear-gradient(142deg, #2D74FF 0%, #1D5CE5 56%, #1341B3 100%)',
  sky:
    'radial-gradient(circle at 86% 35%, rgba(186, 230, 253, 0.48), transparent 46%), linear-gradient(142deg, #38BDF8 0%, #1D72E8 58%, #1652C2 100%)',
  indigo:
    'radial-gradient(circle at 86% 35%, rgba(165, 180, 252, 0.4), transparent 46%), linear-gradient(142deg, #4F7BFF 0%, #2B52D9 58%, #1D3AA8 100%)',
  mint:
    'radial-gradient(circle at 86% 35%, rgba(167, 243, 208, 0.45), transparent 46%), linear-gradient(142deg, #1FA3D4 0%, #1D5CE5 58%, #1648B8 100%)',
};

export function MascotBanner({
  title,
  subtitle,
  eyebrow,
  mascot = 'hero',
  variant = 'cobalt',
  actions,
  badge,
}: MascotBannerProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="subpage-hero"
      style={{ background: VARIANT_BG[variant] }}
    >
      <div style={{ position: 'relative', zIndex: 2, minWidth: 0, flex: 1 }}>
        {(eyebrow || badge) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            {eyebrow && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.18)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                }}
              >
                {eyebrow}
              </span>
            )}
            {badge}
          </div>
        )}
        <h1
          className="font-display"
          style={{
            fontSize: 'clamp(1.45rem, 3.2vw, 2.1rem)',
            fontWeight: 700,
            lineHeight: 1.12,
            letterSpacing: '-0.02em',
            color: '#FFFFFF',
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            style={{
              fontSize: 13,
              color: 'rgba(255,255,255,0.88)',
              marginTop: 5,
              maxWidth: 560,
              lineHeight: 1.45,
            }}
          >
            {subtitle}
          </p>
        )}
        {actions && (
          <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {actions}
          </div>
        )}
      </div>

      {/* Pop-out 3D mascot cutout */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={MASCOT_SRC[mascot]}
        alt=""
        aria-hidden="true"
        className="subpage-hero-mascot"
        draggable={false}
      />
    </motion.section>
  );
}
