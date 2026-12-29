'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarCheck, ChevronRight } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

const PRESETS = [70, 75, 80, 85];

export default function AttendanceSettingsPage() {
  const { data, updateSettings } = useApp();
  const s = data.settings;
  const [saved, setSaved] = useState(false);

  const target = s.targetAttendance || 75;
  const alertLimit = s.lowAttendanceAlertThreshold ?? Math.min(95, target + 5);

  const patch = (updates: Partial<typeof s>) => {
    updateSettings(updates);
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };

  return (
    <SettingSubpageShell
      title="Attendance Settings"
      subtitle="Goals and early warning threshold"
      saved={saved}
    >
      <section className="profile-section" aria-label="Attendance goal">
        <h2 className="profile-section-label">Target Requirement</h2>
        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <label htmlFor="att-target" className="form-label" style={{ marginBottom: 0 }}>
                Minimum Target
              </label>
              <span className="tabular-nums font-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>
                {target}%
              </span>
            </div>
            <input
              id="att-target"
              type="range"
              min={50}
              max={95}
              step={1}
              value={target}
              onChange={(e) => patch({ targetAttendance: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
            {PRESETS.map((pct) => {
              const active = target === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => patch({ targetAttendance: pct })}
                  className="tabular-nums"
                  style={{
                    minHeight: 44,
                    borderRadius: 12,
                    border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                    background: active ? 'var(--accent-light)' : 'var(--bg-base)',
                    color: active ? 'var(--accent)' : 'var(--text-primary)',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {pct}%
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="profile-section" aria-label="Early warning threshold">
        <h2 className="profile-section-label">Alerts</h2>
        <div className="settings-card-padded">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <label htmlFor="att-alert" className="form-label" style={{ marginBottom: 0 }}>
              Low-Attendance Warning
            </label>
            <span className="tabular-nums font-display" style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)' }}>
              {alertLimit}%
            </span>
          </div>
          <input
            id="att-alert"
            type="range"
            min={55}
            max={98}
            step={1}
            value={alertLimit}
            onChange={(e) => patch({ lowAttendanceAlertThreshold: Number(e.target.value) })}
            style={{ width: '100%', accentColor: 'var(--accent)' }}
          />
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8, lineHeight: 1.4 }}>
            Highlights subjects approaching your minimum requirement before you fall below {target}%.
          </p>
        </div>
      </section>

      <div className="settings-card">
        <Link href="/attendance" prefetch={false} className="settings-row-v2">
          <span className="settings-row-icon" style={{ background: '#CCFBF1', color: '#0D9488' }}>
            <CalendarCheck size={18} />
          </span>
          <span className="settings-row-body">
            <span className="settings-row-title">Open Attendance Tracker</span>
            <span className="settings-row-desc">Log classes and view skip budgets</span>
          </span>
          <span className="settings-row-trailing">
            <ChevronRight size={17} color="var(--text-tertiary)" />
          </span>
        </Link>
      </div>
    </SettingSubpageShell>
  );
}
