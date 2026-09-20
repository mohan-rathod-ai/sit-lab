'use client';
/**
 * ChangeRequestModal — For STUDENT role (no edit rights).
 * Lets students suggest a timetable change that goes to admin for review.
 */
import { useState } from 'react';
import { X, Check, Loader2, Send } from 'lucide-react';
import {
  SharedTimetableSlot,
  submitChangeRequest,
} from '@/lib/supabase-timetable';

interface Props {
  slot: SharedTimetableSlot;
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  today: string;
}

type Status = 'idle' | 'submitting' | 'submitted' | 'error';

export default function ChangeRequestModal({ slot, isOpen, onClose, userId, today }: Props) {
  const [proposed, setProposed] = useState({
    start_time: slot.start_time,
    end_time: slot.end_time,
    subject_name: slot.subject_name,
    faculty_name: slot.faculty_name ?? '',
    room: slot.room ?? '',
  });
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async () => {
    if (!reason.trim()) {
      setErrorMsg('Please provide a reason for the change request.');
      setStatus('error');
      return;
    }
    setStatus('submitting');
    const result = await submitChangeRequest({
      section_id: slot.section_id,
      requested_by: userId,
      slot_id: slot.id,
      override_date: today,
      proposed_changes: proposed,
      reason,
    });
    if (result.success) {
      setStatus('submitted');
    } else {
      setErrorMsg(result.error ?? 'Error submitting request');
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
        zIndex: 1001, maxHeight: '88vh', overflowY: 'auto',
        animation: 'slide-in-bottom 0.3s cubic-bezier(0.34,1.56,0.64,1)',
        boxShadow: '0 -24px 80px rgba(0,0,0,0.25)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 0' }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
        </div>
        <div style={{ padding: '20px 20px 8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>💡 Suggest Change</h2>
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>Admin will review your suggestion</p>
            </div>
            <button onClick={onClose} style={{ padding: 8, borderRadius: 12, background: 'var(--bg-base)', border: 'none', cursor: 'pointer' }}>
              <X size={18} color="var(--text-secondary)" />
            </button>
          </div>

          {status === 'submitted' ? (
            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>Request Submitted!</div>
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 6 }}>
                Your suggestion has been sent to the class admin for review. You&apos;ll see the change if approved.
              </div>
              <button onClick={onClose} style={{ marginTop: 24, padding: '14px 32px', borderRadius: 'var(--radius-md)', background: 'var(--accent)', color: 'white', border: 'none', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
                Done
              </button>
            </div>
          ) : (
            <>
              {/* Current */}
              <div style={{ padding: '14px', background: 'var(--bg-base)', borderRadius: 12, marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 8 }}>Current</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{slot.subject_name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>{slot.faculty_name} · {slot.start_time}–{slot.end_time}</div>
                {slot.room && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>{slot.room}</div>}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <label style={lbl}>Start Time</label>
                    <input type="time" value={proposed.start_time} onChange={e => setProposed(p => ({ ...p, start_time: e.target.value }))} style={inp} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={lbl}>End Time</label>
                    <input type="time" value={proposed.end_time} onChange={e => setProposed(p => ({ ...p, end_time: e.target.value }))} style={inp} />
                  </div>
                </div>
                <div>
                  <label style={lbl}>Subject</label>
                  <input type="text" value={proposed.subject_name} onChange={e => setProposed(p => ({ ...p, subject_name: e.target.value }))} style={inp} />
                </div>
                <div>
                  <label style={lbl}>Faculty</label>
                  <input type="text" value={proposed.faculty_name} onChange={e => setProposed(p => ({ ...p, faculty_name: e.target.value }))} style={inp} />
                </div>
                <div>
                  <label style={lbl}>Room</label>
                  <input type="text" value={proposed.room} onChange={e => setProposed(p => ({ ...p, room: e.target.value }))} style={inp} />
                </div>
                <div>
                  <label style={lbl}>Reason *</label>
                  <textarea value={reason} onChange={e => setReason(e.target.value)} style={{ ...inp, minHeight: 72, resize: 'vertical' }} placeholder="Why should this change be made? e.g. 'Class timing changed by department'" />
                </div>
              </div>

              {status === 'error' && (
                <div style={{ marginTop: 12, padding: '12px 14px', background: '#FEE2E2', borderRadius: 12, fontSize: 13, color: '#991B1B' }}>❌ {errorMsg}</div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button onClick={onClose} style={{ flex: 1, padding: '14px', borderRadius: 'var(--radius-md)', border: '1.5px solid var(--border)', background: 'var(--bg-base)', fontSize: 14, fontWeight: 700, cursor: 'pointer', color: 'var(--text-secondary)' }}>
                  Cancel
                </button>
                <button onClick={handleSubmit} disabled={status === 'submitting'} style={{ flex: 2, padding: '14px', borderRadius: 'var(--radius-md)', border: 'none', background: 'var(--accent)', color: 'white', fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  {status === 'submitting' ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={15} />}
                  {status === 'submitting' ? 'Submitting…' : 'Submit Suggestion'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 };
const inp: React.CSSProperties = { width: '100%', padding: '13px 14px', background: 'var(--bg-base)', border: '1.5px solid var(--border)', borderRadius: 'var(--radius-sm)', fontSize: 14, color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' };
