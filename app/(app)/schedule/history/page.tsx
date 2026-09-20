'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, RotateCcw, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { getChangeHistory, ChangeHistoryRecord, DEFAULT_SECTION_ID } from '@/lib/supabase-timetable';

const CHANGE_TYPE_EMOJIS: Record<string, string> = {
  CLASS_TIME_CHANGED: '⏰', SUBJECT_CHANGED: '📚', FACULTY_CHANGED: '👤',
  ROOM_CHANGED: '🏫', CLASS_CANCELLED: '❌', CLASS_ADDED: '➕',
  EXTRA_CLASS_ADDED: '⭐', CLASS_RESCHEDULED: '🔄', FACULTY_SUBSTITUTION: '👥',
  HOLIDAY_OVERRIDE: '🏖️', SPECIAL_CLASS: '✨', SLOT_RESTORED: '↩️',
};

const SCOPE_LABELS: Record<string, string> = {
  THIS_OCCURRENCE: 'This class only',
  THIS_WEEK: 'This week',
  EVERY_WEEK: 'Every week (recurring)',
};

export default function HistoryPage() {
  const [history, setHistory] = useState<ChangeHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getChangeHistory(DEFAULT_SECTION_ID).then(data => {
      setHistory(data);
      setLoading(false);
    });
  }, []);

  const fmt = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
  };

  return (
    <div className="screen">
      <div className="animate-fade-up" style={{ marginBottom: 16 }}>
        <Link href="/schedule" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600 }}>
          <ArrowLeft size={15} /> Back to Schedule
        </Link>
      </div>

      <div className="animate-fade-up" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Clock size={22} color="var(--accent)" />
          <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>Change History</h1>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
          Immutable audit log — III Sem Section M
        </p>
      </div>

      {loading && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px', gap: 10, color: 'var(--text-tertiary)' }}>
          <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} />
          <span style={{ fontSize: 13 }}>Loading history…</span>
        </div>
      )}

      {!loading && history.length === 0 && (
        <div style={{ textAlign: 'center', padding: '48px 24px' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>No history yet</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            Changes to the shared timetable will appear here.
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {history.map(record => (
          <div key={record.id} className="animate-fade-up" style={{
            background: 'var(--bg-surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)', padding: '14px 16px',
            position: 'relative', overflow: 'hidden',
          }}>
            {/* Left bar */}
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: 'var(--accent)', borderRadius: '4px 0 0 4px' }} />
            <div style={{ paddingLeft: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 18 }}>{CHANGE_TYPE_EMOJIS[record.change_type] ?? '✏️'}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {record.change_type.replace(/_/g, ' ')}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                    {fmt(record.changed_at)} · {record.changed_by_role}
                  </div>
                </div>
                <span style={{
                  padding: '3px 10px', borderRadius: 20, fontSize: 10, fontWeight: 700,
                  background: record.approval_status === 'APPROVED' ? '#10B98118' : '#EF444418',
                  color: record.approval_status === 'APPROVED' ? '#10B981' : '#EF4444',
                }}>
                  {record.approval_status}
                </span>
              </div>

              {record.scope && (
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 6 }}>
                  📌 Scope: {SCOPE_LABELS[record.scope] ?? record.scope}
                </div>
              )}

              {/* From → To */}
              {record.old_data && record.new_data && (
                <div style={{ display: 'flex', gap: 10, fontSize: 12 }}>
                  <div style={{ flex: 1, padding: '8px 10px', background: '#EF444408', border: '1px solid #EF444420', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: '#EF4444', marginBottom: 4 }}>FROM</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      {(record.old_data as { subject_name?: string }).subject_name ?? 'Unknown'}
                    </div>
                    {(record.old_data as { faculty_name?: string }).faculty_name && (
                      <div style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>{(record.old_data as { faculty_name?: string }).faculty_name}</div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', fontSize: 18 }}>→</div>
                  <div style={{ flex: 1, padding: '8px 10px', background: '#10B98108', border: '1px solid #10B98120', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: '#10B981', marginBottom: 4 }}>TO</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      {(record.new_data as { subject_name?: string }).subject_name ?? 'Unknown'}
                    </div>
                    {(record.new_data as { faculty_name?: string }).faculty_name && (
                      <div style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>{(record.new_data as { faculty_name?: string }).faculty_name}</div>
                    )}
                  </div>
                </div>
              )}

              {record.reason && (
                <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
                  💬 {record.reason}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div style={{ height: 24 }} />
    </div>
  );
}
