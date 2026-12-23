'use client';

import { AlertCircle, Database, FileSearch, RefreshCw, ShieldAlert, WifiOff } from 'lucide-react';
import type { QuestionPaperErrorKind } from '@/lib/question-papers';

export function DepartmentGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="qp-dept-grid" aria-busy="true" aria-label="Loading departments">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div className="skeleton" style={{ width: 48, height: 28, borderRadius: 8 }} />
            <div className="skeleton" style={{ width: 16, height: 16, borderRadius: 4 }} />
          </div>
          <div>
            <div className="skeleton" style={{ width: '80%', height: 15, marginBottom: 6 }} />
            <div className="skeleton" style={{ width: '48%', height: 12 }} />
          </div>
          <div className="skeleton" style={{ width: '100%', height: 4, borderRadius: 999 }} />
        </div>
      ))}
    </div>
  );
}

export function PaperListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="qp-papers-grid" aria-busy="true" aria-label="Loading question papers">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div className="skeleton" style={{ width: '78%', height: 16, marginBottom: 8 }} />
              <div className="skeleton" style={{ width: '36%', height: 12 }} />
            </div>
            <div className="skeleton" style={{ width: 32, height: 32, borderRadius: 8 }} />
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <div className="skeleton" style={{ width: 64, height: 22, borderRadius: 999 }} />
            <div className="skeleton" style={{ width: 78, height: 22, borderRadius: 999 }} />
            <div className="skeleton" style={{ width: 88, height: 22, borderRadius: 999 }} />
          </div>
          <div className="skeleton" style={{ width: '62%', height: 12 }} />
          <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
            <div className="skeleton" style={{ flex: 1, height: 36, borderRadius: 10 }} />
            <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 10 }} />
            <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 10 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SemesterGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="qp-sem-grid" aria-busy="true" aria-label="Loading semesters">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div className="skeleton" style={{ width: '58%', height: 16 }} />
          <div className="skeleton" style={{ width: '42%', height: 12 }} />
        </div>
      ))}
    </div>
  );
}

export function EmptyPapersState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: '44px 24px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-tertiary)',
          marginBottom: 4,
        }}
      >
        <FileSearch size={22} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</div>
      <p style={{ fontSize: 13, color: 'var(--text-tertiary)', maxWidth: 380, lineHeight: 1.55 }}>
        {description}
      </p>
      {actionLabel && onAction && (
        <button className="btn-ghost" onClick={onAction} style={{ marginTop: 8 }}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function QuestionPapersErrorState({
  kind,
  message,
  onRetry,
}: {
  kind: QuestionPaperErrorKind | null;
  message: string;
  onRetry?: () => void;
}) {
  const Icon =
    kind === 'network'
      ? WifiOff
      : kind === 'permission'
        ? ShieldAlert
        : kind === 'not_configured' || kind === 'missing_table'
          ? Database
          : AlertCircle;

  const title =
    kind === 'not_configured'
      ? 'Supabase connection required'
      : kind === 'missing_table'
        ? 'Question papers table not found'
        : kind === 'permission'
          ? 'Database access restricted'
          : kind === 'network'
            ? 'Connection unavailable'
            : 'Unable to load question papers';

  return (
    <div
      role="alert"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-strong)',
        borderRadius: 'var(--radius-lg)',
        padding: '32px 24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 12,
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          background: kind === 'not_configured' ? 'rgba(var(--accent-rgb), 0.1)' : 'rgba(239, 68, 68, 0.1)',
          color: kind === 'not_configured' ? 'var(--accent)' : '#EF4444',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={22} />
      </div>
      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</div>
      <p style={{ fontSize: 13, color: 'var(--text-secondary)', maxWidth: 460, lineHeight: 1.6 }}>
        {message}
      </p>

      {kind === 'not_configured' && (
        <div
          style={{
            marginTop: 4,
            width: '100%',
            maxWidth: 480,
            textAlign: 'left',
            padding: '14px 16px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-base)',
            border: '1px solid var(--border)',
            fontSize: 12,
            color: 'var(--text-secondary)',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            lineHeight: 1.65,
            overflowX: 'auto',
          }}
        >
          <div>NEXT_PUBLIC_SUPABASE_URL=https://&lt;project-ref&gt;.supabase.co</div>
          <div>NEXT_PUBLIC_SUPABASE_ANON_KEY=&lt;publishable-or-anon-key&gt;</div>
        </div>
      )}

      {kind === 'missing_table' && (
        <p style={{ fontSize: 12, color: 'var(--text-tertiary)', maxWidth: 460, lineHeight: 1.5 }}>
          Run <code style={{ color: 'var(--text-primary)' }}>lib/supabase-question-papers.sql</code> in your Supabase SQL Editor to configure the table, indexes, and RLS policies.
        </p>
      )}

      {onRetry && kind !== 'not_configured' && (
        <button className="btn-primary" onClick={onRetry} style={{ marginTop: 6 }}>
          <RefreshCw size={14} />
          Try again
        </button>
      )}
    </div>
  );
}
