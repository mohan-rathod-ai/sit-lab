'use client';
/**
 * AddExtraClassModal — Bottom sheet for adding a one-time extra class.
 * Does NOT modify the recurring timetable.
 * Clearly labelled as ⭐ EXTRA CLASS in the UI.
 */
import { useState } from 'react';
import { X, Check, Loader2, Plus } from 'lucide-react';
import {
  ExtraClass,
  UserRole,
  canEdit,
  addExtraClass,
  ConflictResult,
  checkAllConflicts,
  DEFAULT_SECTION_ID,
} from '@/lib/supabase-timetable';
import ConflictBanner from './ConflictBanner';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  userRole: UserRole;
  userId: string;
  sectionId?: string;
  presetDate?: string;       // YYYY-MM-DD
}

type SaveStatus = 'idle' | 'checking' | 'saving' | 'saved' | 'error';

export default function AddExtraClassModal({ isOpen, onClose, onSaved, userRole, userId, sectionId = DEFAULT_SECTION_ID, presetDate }: Props) {
  const today = presetDate ?? new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    date: today,
    start_time: '16:00',
    end_time: '17:00',
    subject_name: '',
    subject_code: '',
    faculty_name: '',
    room: '',
    notes: '',
  });
  const [conflicts, setConflicts] = useState<ConflictResult[]>([]);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const isEditor = canEdit(userRole);

  const update = (key: keyof typeof form, value: string) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    if (!form.subject_name.trim()) {
      setErrorMsg('Subject name is required');
      setStatus('error');
      return;
    }
    if (status === 'saving') return;
    setStatus('checking');

    const day = new Date(form.date + 'T00:00:00').getDay();
    const found = await checkAllConflicts(
      sectionId, day, form.start_time, form.end_time,
      form.faculty_name || null, form.room || null, undefined, form.date,
    );
    setConflicts(found);

    if (found.length > 0) {
      setStatus('idle');
      return;
    }

    setStatus('saving');
    const extra: Omit<ExtraClass, 'id' | 'created_at' | 'status'> = {
      section_id: sectionId,
      date: form.date,
      start_time: form.start_time,
      end_time: form.end_time,
      subject_name: form.subject_name,
      subject_code: form.subject_code || undefined,
      faculty_name: form.faculty_name || undefined,
      room: form.room || undefined,
      notes: form.notes || undefined,
      created_by: userId,
    };

    const result = await addExtraClass(extra, userRole);
    if (result.success) {
      setStatus('saved');
      setTimeout(() => { onSaved(); onClose(); setStatus('idle'); setForm({ date: today, start_time: '16:00', end_time: '17:00', subject_name: '', subject_code: '', faculty_name: '', room: '', notes: '' }); }, 800);
    } else {
      setErrorMsg(result.error ?? 'An error occurred');
      setStatus('error');
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 1000 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        background: 'var(--bg-surface)', borderRadius: '24px 24px 0 0',
        zIndex: 1001, maxHeight: '92vh', overflowY: 'auto',
        animation: 'slide-in-bottom 0.3s cubic-bezier(0.34,1.56,0.64,1)',
        boxShadow: '0 -24px 80px rgba(0,0,0,0.25)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 0' }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
        </div>

        <div style={{ padding: '20px 20px 8px' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                ⭐ Add Extra Class
              </h2>
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                One-time class — won&apos;t affect the weekly timetable
              </p>
            </div>
            <button onClick={onClose} style={{ padding: 8, borderRadius: 12, background: 'var(--bg-base)', border: 'none', cursor: 'pointer' }}>
              <X size={18} color="var(--text-secondary)" />
            </button>
          </div>

          {/* Notice */}
          <div style={{ padding: '12px 14px', background: 'rgba(245,158,11,0.1)', border: '1.5px solid rgba(245,158,11,0.3)', borderRadius: 12, fontSize: 12, color: '#92400E', marginBottom: 20 }}>
            ⚠️ This creates a <strong>one-time extra class</strong> for the selected date only. All students in this section will see it immediately.
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Date */}
            <div>
              <label style={lbl}>📅 Date</label>
              <input type="date" value={form.date} onChange={e => update('date', e.target.value)} style={inp} min={today} />
            </div>

            {/* Time */}
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={lbl}>Start Time</label>
                <input type="time" value={form.start_time} onChange={e => update('start_time', e.target.value)} style={inp} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={lbl}>End Time</label>
                <input type="time" value={form.end_time} onChange={e => update('end_time', e.target.value)} style={inp} />
              </div>
            </div>

            {/* Subject */}
            <div>
              <label style={lbl}>📚 Subject Name *</label>
              <input type="text" value={form.subject_name} onChange={e => update('subject_name', e.target.value)} style={inp} placeholder="e.g. Machine Learning" />
            </div>
            <div>
              <label style={lbl}>Subject Code</label>
              <input type="text" value={form.subject_code} onChange={e => update('subject_code', e.target.value)} style={inp} placeholder="Optional" />
            </div>

            {/* Faculty */}
            <div>
              <label style={lbl}>👤 Faculty</label>
              <input type="text" value={form.faculty_name} onChange={e => update('faculty_name', e.target.value)} style={inp} placeholder="e.g. Dr. A S Poornima" />
            </div>

            {/* Room */}
            <div>
              <label style={lbl}>📍 Room / Lab</label>
              <input type="text" value={form.room} onChange={e => update('room', e.target.value)} style={inp} placeholder="e.g. CSL-002" />
            </div>

            {/* Notes */}
            <div>
              <label style={lbl}>Notes</label>
              <textarea value={form.notes} onChange={e => update('notes', e.target.value)} style={{ ...inp, minHeight: 56, resize: 'vertical' }} placeholder="Optional notes for students…" />
            </div>
          </div>

          <ConflictBanner conflicts={conflicts} />

          {status === 'error' && (
            <div style={{ marginTop: 12, padding: '12px 14px', background: '#FEE2E2', border: '1px solid #EF444440', borderRadius: 12, fontSize: 13, color: '#991B1B' }}>
              ❌ {errorMsg}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, marginTop: 20, paddingBottom: 8 }}>
            <button onClick={onClose} style={{ flex: 1, padding: '14px', borderRadius: 'var(--radius-md)', border: '1.5px solid var(--border)', background: 'var(--bg-base)', fontSize: 14, fontWeight: 700, cursor: 'pointer', color: 'var(--text-secondary)' }}>
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={status === 'saving' || status === 'saved' || !isEditor}
              style={{
                flex: 2, padding: '14px', borderRadius: 'var(--radius-md)', border: 'none',
                background: status === 'saved' ? '#10B981' : '#F59E0B',
                color: 'white', fontSize: 14, fontWeight: 700, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                opacity: !isEditor ? 0.5 : 1,
              }}
            >
              {status === 'saving' && <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />}
              {status === 'saved' ? <><Check size={15} /> Added!</> : status === 'saving' ? 'Adding…' : <><Plus size={15} /> Add Extra Class</>}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

const lbl: React.CSSProperties = {
  display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)',
  textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6,
};
const inp: React.CSSProperties = {
  width: '100%', padding: '13px 14px',
  background: 'var(--bg-base)', border: '1.5px solid var(--border)',
  borderRadius: 'var(--radius-sm)', fontSize: 14, color: 'var(--text-primary)',
  outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
};
