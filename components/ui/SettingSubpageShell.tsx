'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';

interface SettingSubpageShellProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  onBack?: () => void;
  saved?: boolean;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function SettingSubpageShell({
  title,
  subtitle,
  backHref = '/profile',
  onBack,
  saved = false,
  headerAction,
  children,
}: SettingSubpageShellProps) {
  return (
    <div className="screen profile-screen animate-fade-in">
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          minHeight: 48,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="icon-btn-touch"
            >
              <ArrowLeft size={18} />
            </button>
          ) : (
            <Link
              href={backHref}
              prefetch={false}
              aria-label="Back"
              className="icon-btn-touch"
            >
              <ArrowLeft size={18} />
            </Link>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1
              className="font-display"
              style={{
                fontSize: 'clamp(1.18rem, 4.2vw, 1.38rem)',
                fontWeight: 700,
                color: 'var(--text-primary)',
                lineHeight: 1.2,
              }}
            >
              {title}
            </h1>
            {subtitle && (
              <p
                style={{
                  fontSize: 12.5,
                  color: 'var(--text-tertiary)',
                  marginTop: 2,
                  lineHeight: 1.35,
                }}
              >
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {saved && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12.5,
                fontWeight: 700,
                color: '#10B981',
              }}
            >
              <Check size={15} /> Saved
            </span>
          )}
          {headerAction}
        </div>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>{children}</div>
    </div>
  );
}
