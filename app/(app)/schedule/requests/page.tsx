'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, ClipboardList, Check, X, Loader2 } from 'lucide-react';
import Link from 'next/link';
import {
  getPendingRequests, reviewChangeRequest, ChangeRequest,
  DEFAULT_SECTION_ID, UserRole
} from '@/lib/supabase-timetable';
import { useApp } from '@/lib/app-context';

export default function RequestsPage() {
  const { data } = useApp();
  const [requests, setRequests] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<number | null>(null);

  const userId = data.settings.usn?.trim() || data.settings.name?.replace(/\s+/g, '-').toLowerCase() || 'anonymous';
  const configuredRole = (data.settings.timetableRole || 'STUDENT') as UserRole;
  const isAdminReviewer =
    configuredRole === 'CLASS_REP' ||
    configuredRole === 'DEPT_ADMIN' ||
    configuredRole === 'SUPER_ADMIN';

  useEffect(() => {
    getPendingRequests(DEFAULT_SECTION_ID).then(data => {
      setRequests(data);
      setLoading(false);
    });
  }, []);

  const handleReview = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    if (!isAdminReviewer) return;
    setReviewing(id);
    const result = await reviewChangeRequest(id, decision, userId, configuredRole);
    if (result.success) {
      setRequests(prev => prev.filter(r => r.id !== id));
    }
    setReviewing(null);
  };

  const fmt = (ts: string) => new Date(ts).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

  return (
    <div className="screen">
      <div className="animate-fade-up" style={{ marginBottom: 12 }}>
        <Link href="/schedule" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600, minHeight: 44 }}>
          <ArrowLeft size={15} /> Back to Schedule
        </Link>
      </div>

      <div className="animate-fade-up" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ClipboardList size={20} color="var(--accent)" />
          <h1 className="font-display" style={{ fontSize: 21, fontWeight: 700, color: 'var(--text-primary)' }}>Change Requests</h1>
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 3 }}>
          Pending timetable suggestions · Role: {configuredRole.replace(/_/g, ' ')}
        </p>
      </div>

      {!isAdminReviewer && (
        <div style={{
          padding: '12px 14px',
          borderRadius: 14,
          background: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          fontSize: 12.5,
          color: 'var(--text-secondary)',
          marginBottom: 14,
          lineHeight: 1.5,
        }}>
          View-only mode. Approving or rejecting shared timetable changes requires a verified Class Rep or Admin role enforced by Supabase Row-Level Security.
        </div>
      )}

      {loading && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px', gap: 10, color: 'var(--text-tertiary)' }}>
          <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} />
          <span style={{ fontSize: 13 }}>Loading requests…</span>
        </div>
      )}

      {!loading && requests.length === 0 && (
        <div style={{ textAlign: 'center', padding: '48px 24px' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>No pending requests</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            Students can suggest timetable changes from the Schedule page.
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {requests.map(req => {
          const changes = req.proposed_changes as Record<string, string>;
          return (
            <div key={req.id} className="animate-fade-up" style={{
              background: 'var(--bg-surface)', border: '1.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)', padding: '16px',
            }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    💡 Student Suggestion
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                    By: {req.requested_by} · {fmt(req.created_at)}
                  </div>
                </div>
                <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: '#F59E0B18', color: '#D97706' }}>
                  PENDING
                </span>
              </div>

              {/* Proposed changes */}
              <div style={{ padding: '10px 12px', background: 'var(--bg-base)', borderRadius: 10, marginBottom: 10, fontSize: 12, color: 'var(--text-secondary)' }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>Proposed Changes:</div>
                {Object.entries(changes).map(([key, val]) => (
                  <div key={key} style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-tertiary)', minWidth: 100 }}>{key.replace(/_/g, ' ')}:</span>
                    <span>{String(val)}</span>
                  </div>
                ))}
              </div>

              {req.reason && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12, fontStyle: 'italic' }}>
                  💬 Reason: {req.reason}
                </div>
              )}

              {/* Action buttons (shown only for admin/class-rep roles; enforced server-side via Supabase RLS) */}
              {isAdminReviewer && (
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={() => handleReview(req.id, 'REJECTED')}
                    disabled={reviewing === req.id}
                    style={{ flex: 1, minHeight: 44, padding: '10px', borderRadius: 'var(--radius-md)', border: '1.5px solid #EF444440', background: '#EF444408', color: '#EF4444', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  >
                    {reviewing === req.id ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <X size={14} />}
                    Reject
                  </button>
                  <button
                    onClick={() => handleReview(req.id, 'APPROVED')}
                    disabled={reviewing === req.id}
                    style={{ flex: 2, minHeight: 44, padding: '10px', borderRadius: 'var(--radius-md)', border: 'none', background: '#10B981', color: 'white', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  >
                    {reviewing === req.id ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Check size={14} />}
                    Approve &amp; Apply
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ height: 24 }} />
    </div>
  );
}
