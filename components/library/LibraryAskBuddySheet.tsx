'use client';

import { useState } from 'react';
import { X, Loader2, ExternalLink, AlertCircle, BookOpen } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { sendBuddyMessage } from '@/lib/ai-client';
import { buildSafeDriveViewUrl, type LibraryItem } from '@/lib/library-types';
import { BuddyMarkdown } from '@/components/buddy/BuddyMarkdown';

const BUDDY_ACTIONS = [
  { id: 'summarize', label: 'Summarize', prompt: 'Summarize this document into clear study notes with key sections and cite page numbers where present.' },
  { id: 'explain', label: 'Explain Topics', prompt: 'Explain the most difficult concepts in this document step by step with simple student-friendly examples.' },
  { id: 'quiz', label: 'Practice Quiz', prompt: 'Generate 5 exam-style practice questions with brief answers strictly from this document.' },
  { id: 'flashcards', label: 'Flashcards', prompt: 'Create 6 concise revision flashcards (Front / Back) based strictly on this document.' },
  { id: 'concepts', label: 'Key Concepts', prompt: 'List the most important definitions, formulas, and exam concepts found in this document.' },
  { id: 'repeated', label: 'Repeated Qs', prompt: 'Identify repeated or high-weightage examination topics strictly from the extracted text of this document.' },
  { id: 'revision', label: 'Revision Plan', prompt: 'Create a focused revision plan for this document covering its major sections.' },
] as const;

interface LibraryAskBuddySheetProps {
  item: LibraryItem | null;
  onClose: () => void;
}

export function LibraryAskBuddySheet({ item, onClose }: LibraryAskBuddySheetProps) {
  const { data } = useApp();
  const [selectedAction, setSelectedAction] = useState<string>('summarize');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sourceNote, setSourceNote] = useState<string | null>(null);

  if (!item) return null;

  const viewUrl = buildSafeDriveViewUrl(item);

  const runAction = async (actionId: string, prompt: string) => {
    setSelectedAction(actionId);
    setLoading(true);
    setError(null);
    setAnswer('');
    setSourceNote(null);

    const res = await sendBuddyMessage({
      apiKey: data.settings.aiApiKey,
      model: data.settings.aiModel || undefined,
      mode: actionId === 'quiz' || actionId === 'repeated' ? 'exam' : 'study',
      libraryFileId: item.id,
      studentContext: {
        firstName: data.settings.name?.split(' ')[0],
        department: data.settings.department,
        semester: data.settings.semester,
      },
      messages: [
        {
          role: 'user',
          content: `${prompt}\n\nDocument title: ${item.title}`,
        },
      ],
      stream: false,
    });

    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }

    setAnswer(res.content || 'No response received.');
    const cite = res.citations?.find((c) => c.id.startsWith('lib_doc_'));
    if (cite?.excerpt) setSourceNote(cite.excerpt);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Ask Buddy AI about ${item.title}`}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        background: 'rgba(15, 23, 42, 0.56)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 680,
          maxHeight: '86vh',
          background: 'var(--bg-surface)',
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          border: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ width: 40, height: 5, borderRadius: 99, background: 'var(--border-strong)', margin: '10px auto 4px' }} />

        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 16px 12px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/characters/ai-buddy.webp"
              alt="Buddy AI"
              style={{ width: 38, height: 38, objectFit: 'contain', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div className="font-display" style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                Ask Buddy AI
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-tertiary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.title}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ask Buddy AI"
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              border: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {!item.contentExtractable && (
            <div
              style={{
                padding: 12,
                borderRadius: 14,
                background: 'rgba(217, 119, 6, 0.10)',
                color: '#B45309',
                fontSize: 12.5,
                lineHeight: 1.45,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <AlertCircle size={16} style={{ marginTop: 2, flexShrink: 0 }} />
              <span>
                Direct on-demand reading works for PDFs, Google Docs, and text files. For this file type, open it directly in Google Drive to study it.
              </span>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {BUDDY_ACTIONS.map((act) => {
              const active = selectedAction === act.id && (loading || Boolean(answer));
              return (
                <button
                  key={act.id}
                  type="button"
                  disabled={loading || !item.contentExtractable}
                  onClick={() => runAction(act.id, act.prompt)}
                  style={{
                    minHeight: 40,
                    padding: '0 13px',
                    borderRadius: 12,
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                    background: active ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: active ? '#FFFFFF' : 'var(--text-primary)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: loading || !item.contentExtractable ? 'not-allowed' : 'pointer',
                    opacity: !item.contentExtractable ? 0.55 : 1,
                  }}
                >
                  {act.label}
                </button>
              );
            })}
          </div>

          {loading && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: 16,
                borderRadius: 16,
                background: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
                fontSize: 13,
              }}
            >
              <Loader2 size={18} className="animate-spin" color="#1D5CE5" />
              <span>Extracting text on demand from Google Drive and asking Buddy AI…</span>
            </div>
          )}

          {error && (
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(239, 68, 68, 0.10)',
                color: '#DC2626',
                fontSize: 13,
                lineHeight: 1.45,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <AlertCircle size={16} style={{ marginTop: 2, flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {answer && (
            <div
              style={{
                padding: 14,
                borderRadius: 16,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                fontSize: 13.5,
                lineHeight: 1.55,
              }}
            >
              {sourceNote && (
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--accent)',
                    fontWeight: 600,
                    marginBottom: 8,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <BookOpen size={13} />
                  <span>{sourceNote}</span>
                </div>
              )}
              <BuddyMarkdown content={answer} />
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
              Content is read on demand only and is not stored on the server.
            </span>
            {viewUrl && (
              <a
                href={viewUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'var(--accent)',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <ExternalLink size={13} />
                <span>Open original</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
