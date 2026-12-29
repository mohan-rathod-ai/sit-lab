'use client';

import { useState } from 'react';
import { Sun, Moon, Smartphone, Monitor, Check, Bell, ChevronRight } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

const THEMES = [
  { id: 'light' as const, label: 'Light', desc: 'Clean bright canvas', icon: Sun },
  { id: 'dark' as const, label: 'Dark', desc: 'Midnight navy palette', icon: Moon },
  { id: 'amoled' as const, label: 'AMOLED', desc: 'True deep black', icon: Smartphone },
  { id: 'system' as const, label: 'System', desc: 'Follow device mode', icon: Monitor },
];

const ACCENTS = [
  { id: '#1D5CE5', label: 'Cobalt' },
  { id: '#0DA352', label: 'Emerald' },
  { id: '#6366F1', label: 'Violet' },
  { id: '#0284C7', label: 'Sky' },
  { id: '#EA580C', label: 'Orange' },
  { id: '#DB2777', label: 'Rose' },
];

export default function AppearanceSettingsPage() {
  const { data, updateSettings } = useApp();
  const s = data.settings;
  const [saved, setSaved] = useState(false);

  const patch = (updates: Partial<typeof s>) => {
    updateSettings(updates);
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };

  return (
    <SettingSubpageShell
      title="Appearance"
      subtitle="Theme, accent colors, and live preview"
      saved={saved}
    >
      {/* Live Theme Preview */}
      <section className="profile-section" aria-label="Live preview">
        <h2 className="profile-section-label">Live Preview</h2>
        <div
          className="settings-card-padded"
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div className="font-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                {s.name?.split(' ')[0] || 'Student'}&apos;s Workspace
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                {(s.theme || 'light').toUpperCase()} · {ACCENTS.find((a) => a.id === s.accentColor)?.label || 'Custom'} accent
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              style={{
                minHeight: 36,
                padding: '0 14px',
                borderRadius: 10,
                border: 'none',
                background: 'var(--accent)',
                color: '#FFFFFF',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'default',
                flexShrink: 0,
              }}
            >
              Sample Action
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--bg-base)',
              border: '1px solid var(--border)',
            }}
          >
            <span
              className="settings-row-icon"
              style={{ background: 'var(--accent-light)', color: 'var(--accent)' }}
            >
              <Bell size={17} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                Next Lecture Reminder
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                Preview of rows and highlights
              </div>
            </div>
            <ChevronRight size={16} color="var(--text-tertiary)" />
          </div>
        </div>
      </section>

      {/* Responsive Theme Grid */}
      <section className="profile-section" aria-label="Theme selection">
        <h2 className="profile-section-label">Theme</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 12,
          }}
        >
          {THEMES.map(({ id, label, desc, icon: Icon }) => {
            const active = s.theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => patch({ theme: id })}
                aria-pressed={active}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 68,
                  padding: '12px 14px',
                  borderRadius: 16,
                  border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                  background: active ? 'var(--accent-light)' : 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    minWidth: 34,
                    borderRadius: 10,
                    background: active ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: active ? '#FFFFFF' : 'var(--text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={17} />
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 700, lineHeight: 1.25 }}>
                    {label}
                  </span>
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-tertiary)', lineHeight: 1.3 }}>
                    {desc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Evenly Spaced Accent Color Circles */}
      <section className="profile-section" aria-label="Accent color">
        <h2 className="profile-section-label">Accent Color</h2>
        <div className="settings-card-padded">
          <div className="accent-grid">
            {ACCENTS.map((accent) => {
              const active = s.accentColor === accent.id;
              return (
                <button
                  key={accent.id}
                  type="button"
                  onClick={() => patch({ accentColor: accent.id })}
                  aria-label={`Accent color ${accent.label}`}
                  aria-pressed={active}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    background: 'transparent',
                    border: 'none',
                    padding: 4,
                    cursor: 'pointer',
                    minWidth: 44,
                  }}
                >
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: accent.id,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#FFFFFF',
                      outline: active ? `2.5px solid ${accent.id}` : '2px solid transparent',
                      outlineOffset: 3,
                    }}
                  >
                    {active && <Check size={17} strokeWidth={3} />}
                  </span>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: active ? 700 : 500,
                      color: active ? 'var(--text-primary)' : 'var(--text-tertiary)',
                    }}
                  >
                    {accent.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Motion Toggle */}
      <section className="profile-section" aria-label="Motion preferences">
        <h2 className="profile-section-label">Motion</h2>
        <div className="settings-card">
          <label className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Interface Animations</span>
              <span className="settings-row-desc">
                Disable subtle transitions to save battery on older phones
              </span>
            </span>
            <span className="settings-row-trailing">
              <span className="settings-toggle">
                <input
                  type="checkbox"
                  checked={s.animationsEnabled !== false}
                  onChange={(e) => patch({ animationsEnabled: e.target.checked })}
                />
                <span className="settings-toggle-track">
                  <span className="settings-toggle-thumb" />
                </span>
              </span>
            </span>
          </label>
        </div>
      </section>
    </SettingSubpageShell>
  );
}
