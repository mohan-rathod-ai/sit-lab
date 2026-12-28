'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Sparkles, X, ChevronRight } from 'lucide-react';
import { TimetableEntry, SUBJECTS } from '@/lib/timetable-data';
import { formatTime12 } from '@/lib/time-utils';

interface AIInsightCardProps {
  nextClass: TimetableEntry | null;
  freePeriodMinutes: number;
  hasApiKey: boolean;
}

export function AIInsightCard({ nextClass, freePeriodMinutes, hasApiKey }: AIInsightCardProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const getSuggestion = () => {
    if (!hasApiKey) {
      return {
        text: 'Connect your AI key in Profile to unlock smart study plans and instant summaries.',
        cta: 'Set up Buddy',
        href: '/profile',
      };
    }
    if (freePeriodMinutes >= 30 && nextClass) {
      const subject = SUBJECTS[nextClass.subjectId];
      return {
        text: `You have ${freePeriodMinutes} free minutes. Review ${subject.shortName} before your ${formatTime12(nextClass.startTime)} class?`,
        cta: 'Plan task',
        href: '/tasks',
      };
    }
    if (freePeriodMinutes >= 20) {
      return {
        text: `You have ${freePeriodMinutes} free minutes. Ideal for a quick focused revision sprint.`,
        cta: 'Start Focus',
        href: '/focus',
      };
    }
    return {
      text: 'Your schedule is packed today. Stay hydrated and take it one class at a time.',
      cta: null,
      href: null,
    };
  };

  const suggestion = getSuggestion();

  return (
    <div
      className="animate-fade-up"
      style={{
        background: 'linear-gradient(145deg, #EFF6FF 0%, #FFFFFF 100%)',
        border: '1.5px solid rgba(29, 92, 229, 0.14)',
        borderRadius: 26,
        padding: '16px',
        position: 'relative',
        overflow: 'visible',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <div style={{ position: 'relative', display: 'flex', gap: 12, alignItems: 'center' }}>
        {/* 3D Buddy Bubble */}
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: 20,
            background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 100%)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
            border: '2px solid #FFFFFF',
            boxShadow: '0 8px 18px rgba(29, 92, 229, 0.24)',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/characters/ai-buddy.webp"
            alt="Study Buddy"
            style={{ width: 56, height: 56, objectFit: 'contain' }}
          />
        </div>

        {/* Content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 3 }}>
            <Sparkles size={12} color="var(--accent)" />
            <span
              className="font-display"
              style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.03em', textTransform: 'uppercase' }}
            >
              Buddy Tip
            </span>
          </div>
          <p style={{ fontSize: 13, color: '#334155', lineHeight: 1.48, marginBottom: suggestion.cta ? 10 : 0 }}>
            {suggestion.text}
          </p>
          {suggestion.cta && suggestion.href && (
            <Link
              href={suggestion.href}
              prefetch={false}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 13px',
                borderRadius: 999,
                background: 'var(--accent)',
                color: '#FFFFFF',
                fontSize: 12,
                fontWeight: 700,
                textDecoration: 'none',
                boxShadow: '0 4px 12px rgba(29, 92, 229, 0.25)',
              }}
            >
              {suggestion.cta} <ChevronRight size={13} />
            </Link>
          )}
        </div>

        <button
          onClick={() => setDismissed(true)}
          aria-label="Dismiss suggestion"
          style={{
            background: 'rgba(15,23,42,0.05)',
            border: 'none',
            borderRadius: '50%',
            width: 28,
            height: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#64748B',
            flexShrink: 0,
            alignSelf: 'flex-start',
          }}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
