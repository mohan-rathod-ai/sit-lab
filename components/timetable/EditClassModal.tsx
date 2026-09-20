'use client';
/**
 * EditClassModal — Bottom sheet modal for editing an existing timetable slot.
 * Role-gated: CLASS_REP and above can save directly, STUDENTS get ChangeRequestModal.
 *
 * Features:
 * - Day, time, subject, faculty, room, type editing
 * - Change scope: THIS CLASS ONLY / THIS WEEK / EVERY WEEK
 * - Inline conflict detection
 * - Optimistic UI with confirm dialog
 * - Mobile-first large touch targets
 */
import { useState, useCallback } from 'react';
import { X, Check, Loader2, AlertTriangle, Clock, BookOpen, User2, MapPin } from 'lucide-react';
import {
  SharedTimetableSlot,
  TimetableOverride,
  ChangeScope,
  ConflictResult,
  UserRole,
  canEdit,
  updateTimetableSlot,
  createDateOverride,
  checkAllConflicts,
} from '@/lib/supabase-timetable';
import ConflictBanner from './ConflictBanner';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLOT_TYPES = ['CLASS', 'LAB', 'TUTORIAL', 'STUDY_HOUR'] as const;
const SLOT_TYPE_LABELS: Record<string, string> = {
  CLASS: '📖 Theory Class', LAB: '🧪 Lab', TUTORIAL: '📝 Tutorial', STUDY_HOUR: '📚 Study Hour',
};

interface Props {
  slot: SharedTimetableSlot;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  userRole: UserRole;
  userId: string;
  today: string;          // YYYY-MM-DD
}

type SaveStatus = 'idle' | 'checking' | 'conflicts' | 'confirming' | 'saving' | 'saved' | 'error';

export default function EditClassModal({ slot, isOpen, onClose, onSaved, userRole, userId, today }: Props) {
  const [form, setForm] = useState({
    day_of_week: slot.day_of_week,
    start_time: slot.start_time,
    end_time: slot.end_time,
    subject_name: slot.subject_name,
    subject_code: slot.subject_code ?? '',
    faculty_name: slot.faculty_name ?? '',
    room: slot.room ?? '',
    slot_type: slot.slot_type,
    reason: '',
    scope: 'THIS_OCCURRENCE' as ChangeScope,
  });
  const [conflicts, setConflicts] = useState<ConflictResult[]>([]);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const isEditor = canEdit(userRole);

  const update = (key: keyof typeof form, value: string | number) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const checkConflicts = useCallback(async (): Promise<ConflictResult[]> => {
    const found = await checkAllConflicts(
      slot.section_id,
      form.day_of_week,
      form.start_time,
      form.end_time,
      form.faculty_name || null,
      form.room || null,
      slot.id,
    );
    setConflicts(found);
    return found;
  }, [slot.section_id, slot.id, form]);

  const handleSave = async () => {
    if (status === 'saving') return;
    setStatus('checking');

    const found = await checkConflicts();
    if (found.length > 0) {
      setStatus('conflicts');
      return;
    }

    setStatus('confirming');
  };

  const handleConfirm = async () => {
    setStatus('saving');
    let result: { success: boolean; error?: string };

    if (form.scope === 'EVERY_WEEK') {
      result = await updateTimetableSlot(
        slot.id,
        {
          day_of_week: form.day_of_week,
          start_time: form.start_time,
          end_time: form.end_time,
          subject_name: form.subject_name,
          subject_code: form.subject_code || undefined,
          faculty_name: form.faculty_name || undefined,
          room: form.room || undefined,
          slot_type: form.slot_type,
        },
        userId,
        userRole,
        form.reason,
        form.scope,
      );
    } else {
      // Date-specific override
      result = await createDateOverride({
        slot_id: slot.id,
        section_id: slot.section_id,
        override_date: today,
        start_time: form.start_time,
        end_time: form.end_time,
        subject_name: form.subject_name,
        subject_code: form.subject_code || undefined,
        faculty_name: form.faculty_name || undefined,
        room: form.room || undefined,
        slot_type: form.slot_type,
        override_type: 'RESCHEDULE',
        reason: form.reason,
        approved_by: userId,
        created_by: userId,
      }, userRole);
    }

    if (result.success) {
      setStatus('saved');
      setTimeout(() => { onSaved(); onClose(); setStatus('idle'); }, 800);
    } else {
      setErrorMsg(result.error ?? 'An error occurred');
      setStatus('error');
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          backdropFilter: 'blur(4px)', zIndex: 1000,
          animation: 'fade-in 0.2s ease',
        }}
      />

      {/* Bottom sheet */}
      <div
        style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          background: 'var(--bg-surface)',
          borderRadius: '24px 24px 0 0',
          zIndex: 1001, maxHeight: '90vh', overflowY: 'auto',
          animation: 'slide-in-bottom 0.3s cubic-bezier(0.34,1.56,0.64,1)',
          boxShadow: '0 -24px 80px rgba(0,0,0,0.25)',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)',
        }}
      >
        {/* Handle bar */}
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 0' }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
        </div>

        <div style={{ padding: '20px 20px 8px' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                ✏️ Edit Class
              </h2>
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                {DAY_NAMES[slot.day_of_week]} · {slot.start_time}–{slot.end_time}
              </p>
            </div>
            <button onClick={onClose} style={{ padding: 8, borderRadius: 12, background: 'var(--bg-base)', border: 'none', cursor: 'pointer' }}>
              <X size={18} color="var(--text-secondary)" />
            </button>
          </div>

          {/* ── Scope selector (prominent) ─────────────────────── */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 10 }}>
              Apply Change To
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {([
                ['THIS_OCCURRENCE', '📌 This class only', `Today (${today})`],
                ['THIS_WEEK', '📅 This week only', 'Affects only this week'],
                ['EVERY_WEEK', '🔁 Every week', 'Updates the recurring timetable for everyone'],
              ] as [ChangeScope, string, string][]).map(([value, label, desc]) => (
                <button
                  key={value}
                  onClick={() => update('scope', value)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '14px 16px', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                    border: `2px solid ${form.scope === value ? 'var(--accent)' : 'var(--border)'}`,
                    background: form.scope === value ? 'rgba(var(--accent-rgb),0.08)' : 'var(--bg-base)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ width: 20, height: 20, borderRadius: '50%', border: `2px solid ${form.scope === value ? 'var(--accent)' : 'var(--border-strong)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {form.scope === value && <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)' }} />}
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: form.scope === value ? 'var(--accent)' : 'var(--text-primary)' }}>{label}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>{desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* ── Form fields ─────────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Day (only for EVERY_WEEK) */}
            {form.scope === 'EVERY_WEEK' && (
              <div>
                <label style={labelStyle}>Day</label>
                <select value={form.day_of_week} onChange={e => update('day_of_week', Number(e.target.value))} style={inputStyle}>
                  {[1, 2, 3, 4, 5, 6].map(d => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}
                </select>
              </div>
            )}

            {/* Time row */}
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}><Clock size={11} /> Start Time</label>
                <input type="time" value={form.start_time} onChange={e => update('start_time', e.target.value)} style={inputStyle} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}><Clock size={11} /> End Time</label>
                <input type="time" value={form.end_time} onChange={e => update('end_time', e.target.value)} style={inputStyle} />
              </div>
            </div>

            {/* Subject */}
            <div>
              <label style={labelStyle}><BookOpen size={11} /> Subject Name</label>
              <input type="text" value={form.subject_name} onChange={e => update('subject_name', e.target.value)} style={inputStyle} placeholder="e.g. Operating Systems" />
            </div>
            <div>
              <label style={labelStyle}>Subject Code</label>
              <input type="text" value={form.subject_code} onChange={e => update('subject_code', e.target.value)} style={inputStyle} placeholder="e.g. P3CI3" />
            </div>

            {/* Faculty */}
            <div>
              <label style={labelStyle}><User2 size={11} /> Faculty Name</label>
              <input type="text" value={form.faculty_name} onChange={e => update('faculty_name', e.target.value)} style={inputStyle} placeholder="e.g. Dr. A S Poornima" />
            </div>

            {/* Room */}
            <div>
              <label style={labelStyle}><MapPin size={11} /> Room / Lab</label>
              <input type="text" value={form.room} onChange={e => update('room', e.target.value)} style={inputStyle} placeholder="e.g. CSL-002" />
            </div>

            {/* Class type */}
            <div>
              <label style={labelStyle}>Class Type</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {SLOT_TYPES.map(t => (
                  <button key={t} onClick={() => update('slot_type', t)} style={{
                    padding: '8px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                    border: `1.5px solid ${form.slot_type === t ? 'var(--accent)' : 'var(--border)'}`,
                    background: form.slot_type === t ? 'var(--accent)' : 'var(--bg-base)',
                    color: form.slot_type === t ? 'white' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease',
                  }}>{SLOT_TYPE_LABELS[t]}</button>
                ))}
              </div>
            </div>

            {/* Reason */}
            <div>
              <label style={labelStyle}>Reason (optional)</label>
              <textarea
                value={form.reason}
                onChange={e => update('reason', e.target.value)}
                style={{ ...inputStyle, minHeight: 64, resize: 'vertical' }}
                placeholder="Why is this change being made?"
              />
            </div>
          </div>

          {/* Conflicts */}
          {(status === 'conflicts' || status === 'confirming') && conflicts.length > 0 && (
            <ConflictBanner conflicts={conflicts} />
          )}

          {/* Error */}
          {status === 'error' && (
            <div style={{ marginTop: 12, padding: '12px 14px', background: '#FEE2E2', border: '1px solid #EF444440', borderRadius: 12, fontSize: 13, color: '#991B1B' }}>
              ❌ {errorMsg}
            </div>
          )}

          {/* Confirm dialog */}
          {status === 'confirming' && (
            <div style={{ marginTop: 16, padding: '16px', background: 'var(--bg-base)', border: '2px solid var(--accent)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>Confirm Timetable Change</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                <span style={{ color: 'var(--text-tertiary)' }}>FROM:</span><br />
                {slot.subject_name} · {slot.faculty_name} · {slot.start_time}–{slot.end_time}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>
                <span style={{ color: 'var(--accent)', fontWeight: 700 }}>TO:</span><br />
                {form.subject_name} · {form.faculty_name} · {form.start_time}–{form.end_time}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 16 }}>
                Scope: <strong>{form.scope.replace(/_/g, ' ')}</strong>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setStatus('idle')} style={{ flex: 1, padding: '12px', borderRadius: 'var(--radius-sm)', border: '1.5px solid var(--border)', background: 'var(--bg-surface)', fontSize: 13, fontWeight: 700, cursor: 'pointer', color: 'var(--text-secondary)' }}>
                  ← Back
                </button>
                <button onClick={handleConfirm} style={{ flex: 2, padding: '12px', borderRadius: 'var(--radius-sm)', border: 'none', background: 'var(--accent)', color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Check size={15} /> Confirm Change
                </button>
              </div>
            </div>
          )}

          {/* Action buttons */}
          {status !== 'confirming' && (
            <div style={{ display: 'flex', gap: 10, marginTop: 20, paddingBottom: 8 }}>
              <button onClick={onClose} style={{ flex: 1, padding: '14px', borderRadius: 'var(--radius-md)', border: '1.5px solid var(--border)', background: 'var(--bg-base)', fontSize: 14, fontWeight: 700, cursor: 'pointer', color: 'var(--text-secondary)' }}>
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={status === 'saving' || status === 'saved' || !isEditor}
                style={{
                  flex: 2, padding: '14px', borderRadius: 'var(--radius-md)', border: 'none',
                  background: status === 'saved' ? '#10B981' : 'var(--accent)',
                  color: 'white', fontSize: 14, fontWeight: 700, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  opacity: !isEditor ? 0.5 : 1,
                  transition: 'all 0.2s ease',
                }}
              >
                {status === 'saving' && <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />}
                {status === 'saved' && <Check size={15} />}
                {status === 'saved' ? 'Saved!' : status === 'saving' ? 'Saving…' : status === 'checking' ? 'Checking…' : 'Save Changes'}
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 4,
  fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)',
  textTransform: 'uppercase', letterSpacing: '0.06em',
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '13px 14px',
  background: 'var(--bg-base)', border: '1.5px solid var(--border)',
  borderRadius: 'var(--radius-sm)', fontSize: 14, color: 'var(--text-primary)',
  outline: 'none', boxSizing: 'border-box',
  fontFamily: 'inherit',
};
