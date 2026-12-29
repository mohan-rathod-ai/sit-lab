'use client';

import { useMemo, useState } from 'react';
import { Send, Mail, Star, Trash2 } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { APP_VERSION, type SupportEntry } from '@/lib/store';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

const TOPICS = ['General', 'Feature Request', 'Design & Layout', 'Performance', 'AI Assistant'];

export default function FeedbackPage() {
  const { data, addSupportEntry, deleteSupportEntry } = useApp();
  const [category, setCategory] = useState(TOPICS[0]);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [savedEntry, setSavedEntry] = useState<SupportEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupportEntry | null>(null);

  const items = useMemo(
    () => (data.supportEntries ?? []).filter((e) => e.kind === 'feedback'),
    [data.supportEntries]
  );

  const buildMailtoHref = (entry: { category: string; title: string; message: string; rating?: number }) => {
    const subject = `[SIT Lab v${APP_VERSION}] Feedback: ${entry.title}`;
    const body = [
      `Topic: ${entry.category}`,
      entry.rating ? `Rating: ${entry.rating}/5` : '',
      `App Version: ${APP_VERSION}`,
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
      setError('Add a short title for your feedback.');
      return;
    }
    if (!message.trim()) {
      setError('Share your thoughts before submitting.');
      return;
    }
    setError('');
    const created = addSupportEntry({
      kind: 'feedback',
      category,
      rating,
      title: title.trim(),
      message: message.trim(),
    });
    setSavedEntry(created);
    setTitle('');
    setMessage('');
    setRating(5);
  };

  return (
    <SettingSubpageShell
      title="Feedback"
      subtitle="Save suggestions locally or open an email draft"
    >
      <form onSubmit={handleSubmit} className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }} noValidate>
        <div>
          <span className="form-label">How is SIT Lab &amp; Buddy AI working for you?</span>
          <div style={{ display: 'flex', gap: 8 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`Rate ${n} out of 5`}
                aria-pressed={rating === n}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  border: `1.5px solid ${n <= rating ? '#F59E0B' : 'var(--border)'}`,
                  background: n <= rating ? 'rgba(245, 158, 11, 0.14)' : 'var(--bg-base)',
                  color: n <= rating ? '#D97706' : 'var(--text-tertiary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <Star size={18} fill={n <= rating ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="fb-topic" className="form-label">Topic</label>
          <select
            id="fb-topic"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {TOPICS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="fb-title" className="form-label">Headline</label>
          <input
            id="fb-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Love the compact settings layout"
          />
        </div>

        <div>
          <label htmlFor="fb-message" className="form-label">Details</label>
          <textarea
            id="fb-message"
            className="input"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="What should we keep or improve next?"
            style={{ resize: 'vertical', minHeight: 96 }}
          />
        </div>

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="settings-btn-primary">
          <Send size={16} />
          <span>Save Feedback</span>
        </button>
      </form>

      {savedEntry && (
        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#059669' }}>
            Thank you — feedback saved on this device.
          </div>
          <a href={buildMailtoHref(savedEntry)} className="settings-btn-secondary">
            <Mail size={16} />
            <span>Open Email Draft</span>
          </a>
        </div>
      )}

      <section className="profile-section" aria-label="Saved feedback">
        <h2 className="profile-section-label">Saved Feedback ({items.length})</h2>
        {items.length === 0 ? (
          <div className="settings-card-padded" style={{ fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'center' }}>
            No feedback saved yet.
          </div>
        ) : (
          <div className="settings-card">
            {items.map((entry) => (
              <div key={entry.id} className="settings-row-v2 no-icon" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                <div className="settings-row-body">
                  <div className="settings-row-title">{entry.title}</div>
                  <div className="settings-row-desc tabular-nums">
                    {entry.category} · {entry.rating ? `${entry.rating}/5 · ` : ''}{new Date(entry.createdAt).toLocaleDateString()}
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
        title="Delete feedback entry?"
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
