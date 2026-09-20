'use client';
/**
 * ConflictBanner — Displays faculty/room/section timetable conflicts.
 * Shows inline before the user commits a change.
 */
import { AlertTriangle } from 'lucide-react';
import { ConflictResult } from '@/lib/supabase-timetable';

interface Props {
  conflicts: ConflictResult[];
}

const CONFLICT_COLORS: Record<ConflictResult['type'], { bg: string; border: string; icon: string }> = {
  FACULTY:  { bg: '#FEF3C715', border: '#F59E0B40', icon: '👤' },
  ROOM:     { bg: '#FEE2E215', border: '#EF444440', icon: '🏫' },
  SECTION:  { bg: '#EDE9FE15', border: '#7C3AED40', icon: '📋' },
};

export default function ConflictBanner({ conflicts }: Props) {
  if (conflicts.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
      {conflicts.map((c, i) => {
        const colors = CONFLICT_COLORS[c.type];
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '12px 14px',
              background: colors.bg,
              border: `1.5px solid ${colors.border}`,
              borderRadius: 'var(--radius-sm)',
              animation: 'slide-in-bottom 0.2s ease',
            }}
          >
            <span style={{ fontSize: 18, lineHeight: 1, flexShrink: 0 }}>{colors.icon}</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#92400E', marginBottom: 4 }}>
                {c.type} CONFLICT
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {c.description}
              </div>
              {c.conflictingSlot && (
                <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-tertiary)', padding: '5px 10px', background: 'rgba(0,0,0,0.04)', borderRadius: 8 }}>
                  {c.conflictingSlot.subject_name}
                  {c.conflictingSlot.faculty_name && ` · ${c.conflictingSlot.faculty_name}`}
                  {c.conflictingSlot.start_time && ` · ${c.conflictingSlot.start_time}–${c.conflictingSlot.end_time}`}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
