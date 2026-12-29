'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Cloud, CloudOff, RefreshCw, Shield, ChevronRight } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { isSupabaseConfigured } from '@/lib/supabase';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

export default function CloudSyncSettingsPage() {
  const { data, isSyncing, lastSynced, manualSync } = useApp();
  const s = data.settings;
  const supabaseReady = isSupabaseConfigured();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSyncNow = async () => {
    setFeedback(null);
    const res = await manualSync();
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <SettingSubpageShell
      title="Cloud Synchronization"
      subtitle="Backup status and manual sync"
    >
      <div
        className="settings-card-padded"
        style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}
      >
        <span
          className="settings-row-icon"
          style={{
            background: supabaseReady && !s.privacyLocalOnly ? '#DCFCE7' : '#FEF3C7',
            color: supabaseReady && !s.privacyLocalOnly ? '#059669' : '#D97706',
          }}
        >
          {supabaseReady ? <Cloud size={18} /> : <CloudOff size={18} />}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
            {!supabaseReady
              ? 'Local-Only Environment'
              : s.privacyLocalOnly
              ? 'Sync Paused by Privacy Mode'
              : 'Cloud Sync Ready'}
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
            {!supabaseReady
              ? 'Cloud sync is not configured for this deployment. All notes, tasks, subjects, and settings are stored locally on this device.'
              : s.privacyLocalOnly
              ? 'Local-Only Mode is enabled, so nothing leaves this device until you turn it off in Privacy & Security.'
              : 'Tasks and notes can synchronize with your configured Supabase workspace.'}
          </p>
        </div>
      </div>

      <section className="profile-section" aria-label="Sync details">
        <h2 className="profile-section-label">Status</h2>
        <div className="settings-card">
          <div className="settings-row-v2 no-icon" style={{ cursor: 'default' }}>
            <span className="settings-row-body">
              <span className="settings-row-title">Last Synced</span>
              <span className="settings-row-desc">Automatic when online</span>
            </span>
            <span className="settings-row-trailing tabular-nums" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {lastSynced || 'Not synced yet'}
            </span>
          </div>

          <div className="settings-row-v2 no-icon" style={{ cursor: 'default' }}>
            <span className="settings-row-body">
              <span className="settings-row-title">Local Records</span>
              <span className="settings-row-desc">Stored in this browser</span>
            </span>
            <span className="settings-row-trailing tabular-nums" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {data.tasks.length + data.notes.length}
            </span>
          </div>
        </div>
      </section>

      <button
        type="button"
        onClick={handleSyncNow}
        disabled={isSyncing || !supabaseReady || Boolean(s.privacyLocalOnly)}
        className="settings-btn-primary"
      >
        <RefreshCw size={16} className={isSyncing ? 'animate-spin' : undefined} />
        <span>{isSyncing ? 'Synchronizing…' : 'Sync Now'}</span>
      </button>

      {feedback && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: feedback.ok ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.10)',
            color: feedback.ok ? '#059669' : '#DC2626',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {feedback.text}
        </div>
      )}

      <div className="settings-card">
        <Link href="/profile/privacy" prefetch={false} className="settings-row-v2">
          <span className="settings-row-icon" style={{ background: '#FEE2E2', color: '#DC2626' }}>
            <Shield size={18} />
          </span>
          <span className="settings-row-body">
            <span className="settings-row-title">Privacy &amp; Security</span>
            <span className="settings-row-desc">Toggle Local-Only Mode</span>
          </span>
          <span className="settings-row-trailing">
            <ChevronRight size={17} color="var(--text-tertiary)" />
          </span>
        </Link>
      </div>
    </SettingSubpageShell>
  );
}
