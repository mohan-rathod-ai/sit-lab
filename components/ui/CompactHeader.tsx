'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface CompactHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  mascotSrc?: string;
  backHref?: string;
  action?: ReactNode;
}

export function CompactHeader({
  eyebrow,
  title,
  subtitle,
  mascotSrc,
  backHref,
  action,
}: CompactHeaderProps) {
  return (
    <div className="compact-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
        {backHref && (
          <Link
            href={backHref}
            prefetch={false}
            aria-label="Go back"
            style={{
              width: 40,
              height: 40,
              minWidth: 40,
              borderRadius: 12,
              background: 'rgba(255,255,255,0.16)',
              border: '1px solid rgba(255,255,255,0.22)',
              color: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              textDecoration: 'none',
            }}
          >
            <ArrowLeft size={18} />
          </Link>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          {eyebrow && (
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: '#FDE047',
                marginBottom: 2,
              }}
            >
              {eyebrow}
            </div>
          )}
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(1.2rem, 4.2vw, 1.55rem)',
              fontWeight: 700,
              lineHeight: 1.15,
              color: '#FFFFFF',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              style={{
                fontSize: 12,
                color: 'rgba(239,246,255,0.88)',
                marginTop: 2,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        {action}
        {mascotSrc && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={mascotSrc}
            alt=""
            draggable={false}
            style={{
              width: 68,
              height: 68,
              objectFit: 'contain',
              marginRight: -4,
              marginBottom: -14,
              filter: 'drop-shadow(0 6px 10px rgba(9, 28, 86, 0.3))',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          />
        )}
      </div>
    </div>
  );
}
