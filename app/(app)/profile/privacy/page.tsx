'use client';

import { useState } from 'react';
import { ShieldCheck, KeyRound, MessageSquareOff, ChevronRight } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

export default function PrivacySecuritySettingsPage() {
  const { data, updateSettings, clearChat } = useApp();
  const s = data.settings;
  const [saved, setSaved] = useState(false);
  const [confirmClearKey, setConfirmClearKey] = useState(false);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const patch = (updates: Partial<typeof s>) => {
    updateSettings(updates);
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };

  return (
    <SettingSubpageShell
      title="Privacy & Security"
      subtitle="USN visibility, local mode, and stored keys"
      saved={saved}
    >
      <section className="profile-section" aria-label="Privacy switches">
        <h2 className="profile-section-label">Privacy Controls</h2>
        <div className="settings-card">
          <label className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Mask USN on Profile</span>
              <span className="settings-row-desc">
                Hides middle digits when someone views your screen
              </span>
            </span>
            <span className="settings-row-trailing">
              <span className="settings-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(s.privacyHideUsn)}
                  onChange={(e) => patch({ privacyHideUsn: e.target.checked })}
                />
                <span className="settings-toggle-track">
                  <span className="settings-toggle-thumb" />
                </span>
              </span>
            </span>
          </label>

          <label className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Local-Only Mode</span>
              <span className="settings-row-desc">
                Keeps tasks, notes, and exams strictly on this device
              </span>
            </span>
            <span className="settings-row-trailing">
              <span className="settings-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(s.privacyLocalOnly)}
                  onChange={(e) => patch({ privacyLocalOnly: e.target.checked })}
                />
                <span className="settings-toggle-track">
                  <span className="settings-toggle-thumb" />
                </span>
              </span>
            </span>
          </label>
        </div>
      </section>

      <section className="profile-section" aria-label="Stored data cleanup">
        <h2 className="profile-section-label">Cleanup</h2>
        <div className="settings-card">
          <button
            type="button"
            onClick={() => setConfirmClearKey(true)}
            disabled={!s.aiApiKey}
            className="settings-row-v2"
          >
            <span className="settings-row-icon" style={{ background: '#FEF3C7', color: '#D97706' }}>
              <KeyRound size={18} />
            </span>
            <span className="settings-row-body">
              <span className="settings-row-title">Clear Personal AI Key</span>
              <span className="settings-row-desc">
                {s.aiApiKey ? 'Remove fallback key from this device' : 'No personal key stored'}
              </span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </button>

          <button type="button" onClick={() => setConfirmClearChat(true)} className="settings-row-v2">
            <span className="settings-row-icon" style={{ background: '#E0E7FF', color: '#4F46E5' }}>
              <MessageSquareOff size={18} />
            </span>
            <span className="settings-row-body">
              <span className="settings-row-title">Clear Saved AI Chat History</span>
              <span className="settings-row-desc">Removes locally stored assistant messages</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </button>
        </div>
      </section>

      <div className="settings-card-padded" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <ShieldCheck size={20} color="#10B981" style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Built-in protections:</strong> Shared AI keys remain server-side only. Link summaries block private network addresses, AI routes apply burst limits, and student roles cannot be elevated from the browser.
        </div>
      </div>

      {notice && (
        <div style={{ padding: '12px 14px', borderRadius: 14, background: 'rgba(16,185,129,0.12)', color: '#059669', fontSize: 13, fontWeight: 600 }}>
          {notice}
        </div>
      )}

      <ConfirmModal
        open={confirmClearKey}
        title="Remove personal AI key?"
        description="Your optional fallback key will be removed from this browser. If the server key is configured, AI features will continue working."
        confirmLabel="Remove Key"
        danger
        onCancel={() => setConfirmClearKey(false)}
        onConfirm={() => {
          updateSettings({ aiApiKey: '' });
          setConfirmClearKey(false);
          setNotice('Personal AI key removed from this device.');
        }}
      />

      <ConfirmModal
        open={confirmClearChat}
        title="Clear AI chat history?"
        description="This clears saved assistant conversations from this device."
        confirmLabel="Clear History"
        onCancel={() => setConfirmClearChat(false)}
        onConfirm={() => {
          clearChat();
          setConfirmClearChat(false);
          setNotice('AI chat history cleared.');
        }}
      />
    </SettingSubpageShell>
  );
}
