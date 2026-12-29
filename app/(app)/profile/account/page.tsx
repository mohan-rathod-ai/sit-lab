'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Shield, RotateCcw, Cloud, ChevronRight } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { isSupabaseConfigured } from '@/lib/supabase';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

export default function AccountManagementPage() {
  const { data, resetAllData } = useApp();
  const s = data.settings;
  const supabaseReady = isSupabaseConfigured();
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <SettingSubpageShell
      title="Account Management"
      subtitle="Active profile, role, and portal access"
    >
      <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Active Profile
          </span>
          <span className="font-mono-num tabular-nums" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)' }}>
            {s.privacyHideUsn ? '••••••' : s.usn || 'Not set'}
          </span>
        </div>
        <div className="font-display" style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>
          {s.name || 'Student'}
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
          {[s.semester || '—', s.section ? `Section ${s.section}` : '', s.group ? `Batch ${s.group}` : '']
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>

      <div className="settings-card-padded" style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <Shield size={19} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 2 }}>
            Timetable Role: {s.timetableRole || 'STUDENT'}
          </strong>
          Administrative actions (such as approving timetable changes) are enforced by server-side access policies and cannot be switched from this screen.
        </div>
      </div>

      <section className="profile-section" aria-label="Account links">
        <h2 className="profile-section-label">Manage</h2>
        <div className="settings-card">
          <Link href="/profile/sync" prefetch={false} className="settings-row-v2">
            <span className="settings-row-icon" style={{ background: '#DBEAFE', color: '#2563EB' }}>
              <Cloud size={18} />
            </span>
            <span className="settings-row-body">
              <span className="settings-row-title">Cloud Synchronization</span>
              <span className="settings-row-desc">
                {supabaseReady ? 'Supabase configured' : 'Local-only storage active'}
              </span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </Link>

          <Link href="/portal" prefetch={false} className="settings-row-v2">
            <span className="settings-row-icon" style={{ background: '#E0E7FF', color: '#4F46E5' }}>
              <ExternalLink size={18} />
            </span>
            <span className="settings-row-body">
              <span className="settings-row-title">Open Student Portal</span>
              <span className="settings-row-desc">Launch your college SIMS/ERP shortcut</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </Link>

          <button type="button" onClick={() => setConfirmClear(true)} className="settings-row-v2">
            <span className="settings-row-icon" style={{ background: '#FEE2E2', color: '#DC2626' }}>
              <RotateCcw size={18} />
            </span>
            <span className="settings-row-body">
              <span className="settings-row-title" style={{ color: '#DC2626' }}>
                Reset Device Profile
              </span>
              <span className="settings-row-desc">
                Clears profile and restores default settings
              </span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmClear}
        title="Reset device profile?"
        description="This clears local profile settings and records stored in this browser. Export a backup first from Data & Backup if needed."
        confirmLabel="Reset Profile"
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          resetAllData();
          setConfirmClear(false);
        }}
      />
    </SettingSubpageShell>
  );
}
