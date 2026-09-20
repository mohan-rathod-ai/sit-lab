'use client';
/**
 * TimetableSlotCard — Individual class card with live status and role-gated Edit button.
 * Supports: regular, override, extra class, cancelled.
 */
import { useState } from 'react';
import { Edit3, MessageSquare, MapPin, User2, Clock, X, Star } from 'lucide-react';
import { EffectiveSlot, SharedTimetableSlot, UserRole, canEdit } from '@/lib/supabase-timetable';
import EditClassModal from './EditClassModal';
import ChangeRequestModal from './ChangeRequestModal';

const TYPE_CONFIG = {
  REGULAR: { bg: 'var(--bg-surface)', border: 'var(--border)', accent: 'var(--accent)', badge: null },
  OVERRIDE: { bg: 'rgba(59,130,246,0.06)', border: 'rgba(59,130,246,0.25)', accent: '#3B82F6', badge: '✏️ Modified' },
  EXTRA: { bg: 'rgba(245,158,11,0.06)', border: 'rgba(245,158,11,0.25)', accent: '#F59E0B', badge: '⭐ Extra Class' },
  CANCELLED: { bg: 'rgba(239,68,68,0.04)', border: 'rgba(239,68,68,0.2)', accent: '#EF4444', badge: '❌ Cancelled' },
};

const SLOT_TYPE_ICONS: Record<string, string> = {
  CLASS: '📖', LAB: '🧪', TUTORIAL: '📝', STUDY_HOUR: '📚',
};

interface Props {
  slot: EffectiveSlot;
  rawSlot?: SharedTimetableSlot;    // original DB slot for editing
  userRole: UserRole;
  userId: string;
  today: string;
  isCurrent?: boolean;
  onUpdated: () => void;
}

export default function TimetableSlotCard({
  slot, rawSlot, userRole, userId, today, isCurrent, onUpdated,
}: Props) {
  const [editOpen, setEditOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);

  const cfg = TYPE_CONFIG[slot.type];
  const icon = SLOT_TYPE_ICONS[slot.slot_type] ?? '📖';

  // Format time to 12h
  const fmt = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    const ap = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ap}`;
  };

  const durationMin = (() => {
    const [sh, sm] = slot.start_time.split(':').map(Number);
    const [eh, em] = slot.end_time.split(':').map(Number);
    return (eh * 60 + em) - (sh * 60 + sm);
  })();

  return (
    <>
      <div
        style={{
          background: cfg.bg,
          border: `1.5px solid ${isCurrent ? cfg.accent : cfg.border}`,
          borderRadius: 'var(--radius-md)',
          padding: '14px 16px',
          position: 'relative',
          overflow: 'hidden',
          transition: 'all 0.2s ease',
          boxShadow: isCurrent ? `0 4px 16px ${cfg.accent}20` : 'none',
          opacity: slot.is_cancelled ? 0.65 : 1,
        }}
      >
        {/* Left accent line */}
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 4,
          background: isCurrent ? cfg.accent : `${cfg.accent}50`,
          borderRadius: '4px 0 0 4px',
        }} />

        {/* NOW badge */}
        {isCurrent && !slot.is_cancelled && (
          <div style={{
            position: 'absolute', top: 12, right: 12,
            padding: '3px 8px', borderRadius: 20,
            background: cfg.accent, color: 'white',
            fontSize: 10, fontWeight: 800,
            animation: 'pulse 2s ease-in-out infinite',
          }}>
            NOW
          </div>
        )}

        {/* Type badge */}
        {cfg.badge && (
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            padding: '3px 10px', borderRadius: 20,
            background: `${cfg.accent}20`, color: cfg.accent,
            fontSize: 11, fontWeight: 700, marginBottom: 8,
          }}>
            {cfg.badge}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, paddingLeft: 8 }}>
          {/* Time column */}
          <div style={{ minWidth: 72, flexShrink: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: isCurrent ? cfg.accent : 'var(--text-primary)' }}>
              {fmt(slot.start_time)}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
              {fmt(slot.end_time)}
            </div>
            <div style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 2 }}>
              {durationMin}min
            </div>
          </div>

          {/* Content */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ fontSize: 16 }}>{icon}</span>
              <div style={{
                fontSize: 15, fontWeight: 800, color: 'var(--text-primary)',
                textDecoration: slot.is_cancelled ? 'line-through' : 'none',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {slot.subject_name}
              </div>
              {slot.subject_code && (
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)', flexShrink: 0 }}>({slot.subject_code})</span>
              )}
            </div>

            {/* Faculty — show substitute if applicable */}
            {(slot.faculty_name || slot.substitute_faculty) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text-secondary)', marginBottom: 3 }}>
                <User2 size={11} />
                {slot.substitute_faculty ? (
                  <span>
                    <span style={{ color: 'var(--text-tertiary)', textDecoration: 'line-through' }}>{slot.faculty_name}</span>
                    {' '}
                    <span style={{ fontWeight: 700, color: '#3B82F6' }}>👤 {slot.substitute_faculty} (Sub)</span>
                  </span>
                ) : slot.faculty_name}
              </div>
            )}

            {/* Room */}
            {slot.room && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 3 }}>
                <MapPin size={10} /> {slot.room}
              </div>
            )}

            {/* Notes */}
            {slot.notes && (
              <div style={{ fontSize: 11, color: cfg.accent, marginTop: 4, fontWeight: 600 }}>
                {slot.notes}
              </div>
            )}

            {/* Action buttons */}
            {!slot.is_cancelled && (
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                {canEdit(userRole) && rawSlot ? (
                  <button
                    onClick={() => setEditOpen(true)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 5,
                      padding: '7px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700,
                      background: 'var(--bg-base)', border: '1.5px solid var(--border)',
                      color: 'var(--text-secondary)', cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <Edit3 size={11} /> Edit
                  </button>
                ) : rawSlot && (
                  <button
                    onClick={() => setRequestOpen(true)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 5,
                      padding: '7px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700,
                      background: 'var(--bg-base)', border: '1.5px solid var(--border)',
                      color: 'var(--text-secondary)', cursor: 'pointer',
                    }}
                  >
                    <MessageSquare size={11} /> Suggest Change
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {editOpen && rawSlot && (
        <EditClassModal
          slot={rawSlot}
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          onSaved={onUpdated}
          userRole={userRole}
          userId={userId}
          today={today}
        />
      )}
      {requestOpen && rawSlot && (
        <ChangeRequestModal
          slot={rawSlot}
          isOpen={requestOpen}
          onClose={() => setRequestOpen(false)}
          userId={userId}
          today={today}
        />
      )}
    </>
  );
}
