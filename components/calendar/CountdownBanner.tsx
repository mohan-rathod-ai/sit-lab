'use client';
import Link from 'next/link';
import { getNextKeyEvents, formatCountdown, EVENT_TYPE_CONFIG } from '@/lib/academic-calendar';

export function CountdownBanner() {
  const events = getNextKeyEvents();

  if (events.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
      {events.map(({ event, daysLeft }) => {
        const config = EVENT_TYPE_CONFIG[event.type];
        const { label, urgency } = formatCountdown(daysLeft);

        const urgencyStyle = {
          critical: { bg: '#FEF2F2', border: '#FCA5A5', accent: '#EF4444', glow: 'rgba(239,68,68,0.15)' },
          warning:  { bg: '#FFFBEB', border: '#FCD34D', accent: '#D97706', glow: 'rgba(217,119,6,0.12)' },
          info:     { bg: '#EFF6FF', border: '#93C5FD', accent: '#2563EB', glow: 'rgba(37,99,235,0.1)' },
          safe:     { bg: '#F0FDF4', border: '#86EFAC', accent: '#059669', glow: 'rgba(5,150,105,0.08)' },
        }[urgency];

        return (
          <Link
            href="/calendar"
            key={event.id}
            style={{
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 16px',
              background: urgencyStyle.bg,
              border: `1px solid ${urgencyStyle.border}`,
              borderRadius: 14,
              boxShadow: urgency === 'critical' ? `0 4px 16px ${urgencyStyle.glow}` : 'none',
              transition: 'transform 0.2s ease',
            }}
          >
            <div style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: config.bg,
              border: `1px solid ${urgencyStyle.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
              flexShrink: 0,
            }}>
              {config.emoji}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#0F0A1E', lineHeight: 1.3 }}>
                {event.title}
              </div>
              <div style={{ fontSize: 11, color: '#8B85A0', marginTop: 2 }}>
                {event.startDate}{event.endDate && event.endDate !== event.startDate ? ` – ${event.endDate}` : ''}
              </div>
            </div>
            <div style={{
              textAlign: 'right',
              flexShrink: 0,
            }}>
              <div style={{
                fontSize: 14,
                fontWeight: 800,
                color: urgencyStyle.accent,
                lineHeight: 1.2,
              }}>
                {label}
              </div>
              <div style={{ fontSize: 10, color: '#8B85A0', marginTop: 2 }}>
                {daysLeft >= 0 ? 'to go' : ''}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
