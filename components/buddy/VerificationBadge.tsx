'use client';

import { ShieldCheck, Globe, Clock, Sparkles, AlertTriangle, ExternalLink } from 'lucide-react';
import {
  VERIFICATION_BADGES,
  type CitationItem,
  type VerificationBadgeId,
} from '@/lib/buddy-constants';

function BadgeIcon({ id, size = 12 }: { id: VerificationBadgeId; size?: number }) {
  switch (id) {
    case 'official_verified':
      return <ShieldCheck size={size} />;
    case 'live_checked':
      return <Globe size={size} />;
    case 'cached_info':
      return <Clock size={size} />;
    case 'unable_to_verify':
      return <AlertTriangle size={size} />;
    default:
      return <Sparkles size={size} />;
  }
}

export function VerificationBadge({ badgeId }: { badgeId?: VerificationBadgeId }) {
  const id = badgeId ?? 'general_guidance';
  const meta = VERIFICATION_BADGES[id] ?? VERIFICATION_BADGES.general_guidance;

  return (
    <span
      title={meta.description}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '2px 8px',
        borderRadius: 999,
        fontSize: 10.5,
        fontWeight: 700,
        background: meta.bg,
        color: meta.text,
        border: `1px solid ${meta.border}`,
        lineHeight: 1.4,
      }}
    >
      <BadgeIcon id={id} size={11} />
      {meta.label}
    </span>
  );
}

export function CitationCards({ citations }: { citations?: CitationItem[] }) {
  if (!citations || citations.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
      <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        Sources ({citations.length})
      </div>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
        {citations.map((c) => {
          const isSafeUrl = /^https?:\/\//i.test(c.url);
          const metaLabel = [
            c.batch || c.academicYear,
            c.sectionNumber ? `Sec ${c.sectionNumber}` : null,
            c.pageNumber ? `p.${c.pageNumber}` : null,
            c.verificationStatus === 'live_checked' ? 'Live' : c.verificationStatus === 'cached' ? 'Cached' : 'Verified',
          ]
            .filter(Boolean)
            .join(' · ');

          return (
            <a
              key={c.id}
              href={isSafeUrl ? c.url : undefined}
              target={isSafeUrl ? '_blank' : undefined}
              rel={isSafeUrl ? 'noopener noreferrer' : undefined}
              style={{
                minWidth: 196,
                maxWidth: 230,
                padding: '8px 10px',
                borderRadius: 12,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                textDecoration: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    lineHeight: 1.3,
                  }}
                >
                  {c.title}
                </span>
                <ExternalLink size={11} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
              </div>
              {metaLabel && (
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent)' }}>{metaLabel}</span>
              )}
              {c.lastCheckedAt && (
                <span style={{ fontSize: 9.5, color: 'var(--text-tertiary)' }}>
                  Checked {new Date(c.lastCheckedAt).toLocaleDateString()}
                </span>
              )}
            </a>
          );
        })}
      </div>
    </div>
  );
}
