'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ChevronDown, ChevronRight } from 'lucide-react';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

interface FaqItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
  linkHref?: string;
  linkLabel?: string;
}

const FAQS: FaqItem[] = [
  {
    id: 'faq-subjects',
    topic: 'Academics',
    question: 'How do I add custom subjects or edit faculty and rooms?',
    answer:
      'Open Profile → My Subjects. Tap Add to create a custom Theory or Laboratory course, or tap the edit icon next to any built-in subject to override its display name, faculty, or classroom on this device.',
    linkHref: '/profile/subjects',
    linkLabel: 'Go to My Subjects',
  },
  {
    id: 'faq-attendance',
    topic: 'Academics',
    question: 'How is my safe-to-skip class count calculated?',
    answer:
      'Attendance uses your minimum target percentage from Attendance Settings. When you are above the target it calculates how many upcoming classes you can miss; when below, it calculates how many consecutive classes you must attend.',
    linkHref: '/profile/attendance',
    linkLabel: 'Attendance Settings',
  },
  {
    id: 'faq-ai',
    topic: 'AI Assistant',
    question: 'Why does the AI assistant hide on Profile pages?',
    answer:
      'The floating mascot hides automatically across Profile forms and settings subpages—and temporarily when typing or opening dialogs—so it never covers inputs, toggles, or save buttons.',
    linkHref: '/profile/ai',
    linkLabel: 'AI Assistant Settings',
  },
  {
    id: 'faq-backup',
    topic: 'Data & Privacy',
    question: 'Where are my notes, tasks, and settings stored?',
    answer:
      'Everything is saved offline-first in your browser storage so the app works even without internet. You can export a full JSON backup anytime from Data & Backup.',
    linkHref: '/profile/data',
    linkLabel: 'Data & Backup',
  },
  {
    id: 'faq-sync',
    topic: 'Data & Privacy',
    question: 'How does Cloud Synchronization work?',
    answer:
      'When Supabase cloud keys are configured for the deployment and Local-Only Mode is off, tasks and notes sync automatically while online. Otherwise, all records stay safely on this device.',
    linkHref: '/profile/sync',
    linkLabel: 'Cloud Synchronization',
  },
  {
    id: 'faq-theme',
    topic: 'Personalization',
    question: 'Can I switch between Light, Dark, AMOLED, and System themes?',
    answer:
      'Yes. Open Profile → Appearance to pick your theme, choose an accent color, and preview changes immediately before returning.',
    linkHref: '/profile/appearance',
    linkLabel: 'Appearance Settings',
  },
];

export default function HelpCenterPage() {
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(FAQS[0].id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.topic.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <SettingSubpageShell
      title="Help Center"
      subtitle="Answers for common SIT Lab & Buddy AI workflows"
    >
      <div style={{ position: 'relative' }}>
        <Search
          size={17}
          color="var(--text-tertiary)"
          style={{
            position: 'absolute',
            left: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
          }}
        />
        <input
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search help topics..."
          aria-label="Search help center"
          style={{ paddingLeft: 42, borderRadius: 14 }}
        />
      </div>

      <section className="profile-section" aria-label="Frequently asked questions">
        <h2 className="profile-section-label">Frequently Asked</h2>
        {filtered.length === 0 ? (
          <div className="settings-card-padded" style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-tertiary)' }}>
            No help topics matched your search.
          </div>
        ) : (
          <div className="settings-card">
            {filtered.map((item) => {
              const expanded = openId === item.id;
              return (
                <div key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    onClick={() => setOpenId(expanded ? null : item.id)}
                    aria-expanded={expanded}
                    className="settings-row-v2 no-icon"
                    style={{ borderBottom: 'none' }}
                  >
                    <span className="settings-row-body">
                      <span className="settings-row-desc" style={{ fontWeight: 600 }}>
                        {item.topic}
                      </span>
                      <span className="settings-row-title">{item.question}</span>
                    </span>
                    <span className="settings-row-trailing">
                      <ChevronDown
                        size={17}
                        color="var(--text-tertiary)"
                        style={{
                          transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.16s ease',
                        }}
                      />
                    </span>
                  </button>
                  {expanded && (
                    <div style={{ padding: '0 16px 14px', fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                      <p>{item.answer}</p>
                      {item.linkHref && (
                        <Link
                          href={item.linkHref}
                          prefetch={false}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            marginTop: 10,
                            fontSize: 13,
                            fontWeight: 700,
                            color: 'var(--accent)',
                            textDecoration: 'none',
                          }}
                        >
                          {item.linkLabel} <ChevronRight size={14} />
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="settings-card">
        <Link href="/profile/report" prefetch={false} className="settings-row-v2 no-icon">
          <span className="settings-row-body">
            <span className="settings-row-title">Still need help?</span>
            <span className="settings-row-desc">Report a problem saved locally or via email draft</span>
          </span>
          <span className="settings-row-trailing">
            <ChevronRight size={17} color="var(--text-tertiary)" />
          </span>
        </Link>
      </div>
    </SettingSubpageShell>
  );
}
