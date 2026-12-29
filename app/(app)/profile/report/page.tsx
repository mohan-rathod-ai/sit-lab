'use client';

import { useMemo, useState } from 'react';
import { Send, Mail, Trash2 } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { APP_VERSION, type SupportEntry } from '@/lib/store';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

const CATEGORIES = ['UI / Layout', 'Timetable / Attendance', 'Notes & Papers', 'AI Assistant', 'Backup & Sync', 'Other'];

export default function ReportProblemPage() {
  const { data, addSupportEntry, deleteSupportEntry } = useApp();
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [savedEntry, setSavedEntry] = useState<SupportEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupportEntry | null>(null);

  const reports = useMemo(
    () => (data.supportEntries ?? []).filter((e) => e.kind === 'bug'),
    [data.supportEntries]
  );

  const buildMailtoHref = (entry: { category: string; title: string; message: string; email?: string }) => {
    const subject = `[SIT Lab v${APP_VERSION}] Issue: ${entry.title}`;
    const body = [
      `Category: ${entry.category}`,
      `App Version: ${APP_VERSION}`,
      entry.email ? `Reply Email: ${entry.email}` : '',
      '',
      entry.message,
    ]
      .filter((line) => line !== undefined)
      .join('\n');
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a short summary of the issue.');
      return;
    }
    if (!message.trim() || message.trim().length < 10) {
      setError('Describe what happened (at least 10 characters).');
      return;
    }
    setError('');
    const created = addSupportEntry({
      kind: 'bug',
      category,
      title: title.trim(),
      message: message.trim(),
      email: email.trim() || undefined,
    });
    setSavedEntry(created);
    setTitle('');
    setMessage('');
    setEmail('');
  };

  return (
    <SettingSubpageShell
      title="Report a Problem"
      subtitle="Save a report locally or open an email draft"
    >
      <form onSubmit={handleSubmit} className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }} noValidate>
        <div>
          <label htmlFor="bug-category" className="form-label">Category</label>
          <select
            id="bug-category"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bug-title" className="form-label">Short Summary</label>
          <input
            id="bug-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Save button clipped on small screen"
          />
        </div>

        <div>
          <label htmlFor="bug-message" className="form-label">What happened?</label>
          <textarea
            id="bug-message"
            className="input"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Steps to reproduce or what looked unexpected..."
            style={{ resize: 'vertical', minHeight: 96 }}
          />
        </div>

        <div>
          <label htmlFor="bug-email" className="form-label">Contact Email (optional)</label>
          <input
            id="bug-email"
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="settings-btn-primary">
          <Send size={16} />
          <span>Save Problem Report</span>
        </button>
      </form>

      {savedEntry && (
        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#059669' }}>
            Report saved locally on this device.
          </div>
          <a href={buildMailtoHref(savedEntry)} className="settings-btn-secondary">
            <Mail size={16} />
            <span>Open Email Draft</span>
          </a>
        </div>
      )}

      <section className="profile-section" aria-label="Saved problem reports">
        <h2 className="profile-section-label">Saved Reports ({reports.length})</h2>
        {reports.length === 0 ? (
          <div className="settings-card-padded" style={{ fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'center' }}>
            No saved reports yet.
          </div>
        ) : (
          <div className="settings-card">
            {reports.map((entry) => (
              <div key={entry.id} className="settings-row-v2 no-icon" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                <div className="settings-row-body">
                  <div className="settings-row-title">{entry.title}</div>
                  <div className="settings-row-desc">
                    {entry.category} · {new Date(entry.createdAt).toLocaleDateString()}
                  </div>
                  <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.45 }}>
                    {entry.message}
                  </p>
                </div>
                <div className="settings-row-trailing">
                  <a
                    href={buildMailtoHref(entry)}
                    aria-label={`Draft email for ${entry.title}`}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--accent)',
                    }}
                  >
                    <Mail size={16} />
                  </a>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(entry)}
                    aria-label={`Delete ${entry.title}`}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      border: 'none',
                      background: 'transparent',
                      color: '#DC2626',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete saved report?"
        description={deleteTarget ? `Remove "${deleteTarget.title}" from your local history?` : ''}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteSupportEntry(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </SettingSubpageShell>
  );
}
