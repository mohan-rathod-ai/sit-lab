'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { APP_VERSION } from '@/lib/store';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

export default function AboutApplicationPage() {
  return (
    <SettingSubpageShell
      title="About Application"
      subtitle="SIT Lab · Buddy AI by Team Gorkodi"
    >
      <div
        className="settings-card-padded"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            minWidth: 64,
            borderRadius: 16,
            background: '#DBEAFE',
            border: '1px solid var(--border)',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/characters/hero.webp"
            alt="SIT Lab mascot"
            draggable={false}
            style={{ width: 58, height: 58, objectFit: 'contain' }}
          />
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 className="font-display" style={{ fontSize: 19, fontWeight: 700, color: 'var(--text-primary)' }}>
            SIT Lab
          </h2>
          <p className="tabular-nums font-mono-num" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent)', marginTop: 2 }}>
            Version {APP_VERSION} · Buddy AI · Team Gorkodi
          </p>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.4 }}>
            Your Intelligent Campus Companion. Independent student app — not an official SIT administration portal.
          </p>
        </div>
      </div>

      <section className="profile-section" aria-label="Application details">
        <h2 className="profile-section-label">Details</h2>
        <div className="settings-card">
          <div className="settings-row-v2 no-icon" style={{ cursor: 'default' }}>
            <span className="settings-row-body">
              <span className="settings-row-title">App Version</span>
            </span>
            <span className="settings-row-trailing tabular-nums font-mono-num" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {APP_VERSION}
            </span>
          </div>
          <div className="settings-row-v2 no-icon" style={{ cursor: 'default' }}>
            <span className="settings-row-body">
              <span className="settings-row-title">Storage Mode</span>
            </span>
            <span className="settings-row-trailing" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Local-first
            </span>
          </div>
          <div className="settings-row-v2 no-icon" style={{ cursor: 'default' }}>
            <span className="settings-row-body">
              <span className="settings-row-title">Institution Profile</span>
            </span>
            <span className="settings-row-trailing" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              SIT Tumakuru
            </span>
          </div>
        </div>
      </section>

      <section className="profile-section" aria-label="Support links">
        <h2 className="profile-section-label">Resources</h2>
        <div className="settings-card">
          <Link href="/profile/help" prefetch={false} className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Help Center</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </Link>
          <Link href="/profile/report" prefetch={false} className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Report a Problem</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </Link>
          <Link href="/buddy" prefetch={false} className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Open Buddy AI</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </Link>
          <Link href="/admin/buddy" prefetch={false} className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Team Gorkodi Admin Console</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </Link>
          <Link href="/profile/feedback" prefetch={false} className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Send Feedback</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </Link>
        </div>
      </section>
    </SettingSubpageShell>
  );
}
