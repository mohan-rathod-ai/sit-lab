'use client';
import Link from 'next/link';
import { getNextKeyEvents, formatCountdown, EVENT_TYPE_CONFIG } from '@/lib/academic-calendar';

export function CountdownBanner() {
  const events = getNextKeyEvents();

  if (events.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {events.map(({ event, daysLeft }) => {
        const config = EVENT_TYPE_CONFIG[event.type];
        const { label, urgency } = formatCountdown(daysLeft);

        const urgencyStyle = {
          critical: { bg: '#FFF1F2', border: '#FECDD3', accent: '#E11D48', glow: 'rgba(225,29,72,0.14)' },
          warning:  { bg: '#FFFBEB', border: '#FDE68A', accent: '#D97706', glow: 'rgba(217,119,6,0.12)' },
          info:     { bg: '#EFF6FF', border: '#BFDBFE', accent: '#1D5CE5', glow: 'rgba(29,92,229,0.12)' },
          safe:     { bg: '#F0FDF4', border: '#BBF7D0', accent: '#059669', glow: 'rgba(5,150,105,0.10)' },
        }[urgency];

        return (
          <Link
            href="/calendar"
            key={event.id}
            style={{
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 13,
              padding: '13px 16px',
              background: urgencyStyle.bg,
              border: `1.5px solid ${urgencyStyle.border}`,
              borderRadius: 22,
              boxShadow: urgency === 'critical' ? `0 8px 20px ${urgencyStyle.glow}` : 'var(--shadow-sm)',
              transition: 'transform 0.2s ease',
            }}
          >
            <div style={{
              width: 44,
              height: 44,
              borderRadius: 15,
              background: config.bg,
              border: `1px solid ${urgencyStyle.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 20,
              flexShrink: 0,
            }}>
              {config.emoji}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="font-display" style={{ fontSize: 14.5, fontWeight: 600, color: '#101D3D', lineHeight: 1.25 }}>
                {event.title}
              </div>
              <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 2 }}>
                {event.startDate}{event.endDate && event.endDate !== event.startDate ? ` – ${event.endDate}` : ''}
              </div>
            </div>
            <div style={{
              textAlign: 'right',
              flexShrink: 0,
              padding: '6px 12px',
              borderRadius: 999,
              background: '#FFFFFF',
              border: `1px solid ${urgencyStyle.border}`,
            }}>
              <div className="font-display" style={{
                fontSize: 13.5,
                fontWeight: 700,
                color: urgencyStyle.accent,
                lineHeight: 1.1,
              }}>
                {label}
              </div>
              {daysLeft >= 0 && (
                <div style={{ fontSize: 9.5, color: '#64748B', marginTop: 1, fontWeight: 600 }}>
                  to go
                </div>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
