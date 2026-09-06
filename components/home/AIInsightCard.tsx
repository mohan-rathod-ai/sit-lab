'use client';
import { useState } from 'react';
import { Sparkles, BookOpen, X, ChevronRight } from 'lucide-react';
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

  // Generate a contextual suggestion without AI
  const getSuggestion = () => {
    if (!hasApiKey) {
      return {
        icon: '🤖',
        text: 'Connect your AI key in Settings to get personalized study suggestions.',
        cta: 'Set up AI',
        href: '/profile',
      };
    }
    if (freePeriodMinutes >= 30 && nextClass) {
      const subject = SUBJECTS[nextClass.subjectId];
      return {
        icon: '🧠',
        text: `You have ${freePeriodMinutes} free minutes. Review ${subject.shortName} before your ${formatTime12(nextClass.startTime)} class?`,
        cta: 'Schedule',
        href: '/tasks',
      };
    }
    if (freePeriodMinutes >= 20) {
      return {
        icon: '📖',
        text: `You have ${freePeriodMinutes} free minutes. Perfect for a quick revision session.`,
        cta: 'Start Focus',
        href: '/focus',
      };
    }
    return {
      icon: '✅',
      text: 'Your schedule is packed today. Stay hydrated and take it one class at a time.',
      cta: null,
      href: null,
    };
  };

  const suggestion = getSuggestion();

  return (
    <div className="animate-fade-up" style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--accent-light)',
      borderRadius: 'var(--radius-lg)',
      padding: '16px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Subtle gradient shimmer */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: `linear-gradient(135deg, rgba(var(--accent-rgb), 0.04), transparent)`,
        pointerEvents: 'none',
      }} />

      <div style={{ position: 'relative', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {/* Icon */}
        <div style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          background: 'rgba(var(--accent-rgb), 0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 18,
          flexShrink: 0,
        }}>
          {suggestion.icon}
        </div>

        {/* Content */}
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Sparkles size={11} color="var(--accent)" />
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              ClassFlow AI
            </span>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: suggestion.cta ? 10 : 0 }}>
            {suggestion.text}
          </p>
          {suggestion.cta && suggestion.href && (
            <a href={suggestion.href} style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--accent)',
              textDecoration: 'none',
            }}>
              {suggestion.cta} <ChevronRight size={12} />
            </a>
          )}
        </div>

        {/* Dismiss */}
        <button
          onClick={() => setDismissed(true)}
          aria-label="Dismiss suggestion"
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--text-tertiary)',
            padding: 2,
            flexShrink: 0,
          }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
