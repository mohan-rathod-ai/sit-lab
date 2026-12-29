'use client';

import { useState } from 'react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

export default function SleepModeSettingsPage() {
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
      title="Sleep Mode"
      subtitle="Bedtime schedule and quiet hours"
      saved={saved}
    >
      <section className="profile-section" aria-label="Sleep controls">
        <h2 className="profile-section-label">Quiet Hours</h2>
        <div className="settings-card">
          <label className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Sleep Mode Overlay</span>
              <span className="settings-row-desc">
                Dims the screen gently during your bedtime window
              </span>
            </span>
            <span className="settings-row-trailing">
              <span className="settings-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(s.sleepModeEnabled)}
                  onChange={(e) => patch({ sleepModeEnabled: e.target.checked })}
                />
                <span className="settings-toggle-track">
                  <span className="settings-toggle-thumb" />
                </span>
              </span>
            </span>
          </label>

          <label className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Wind-Down Reminder</span>
              <span className="settings-row-desc">
                Nudge before your scheduled bedtime
              </span>
            </span>
            <span className="settings-row-trailing">
              <span className="settings-toggle">
                <input
                  type="checkbox"
                  checked={s.sleepReminderEnabled !== false}
                  onChange={(e) => patch({ sleepReminderEnabled: e.target.checked })}
                />
                <span className="settings-toggle-track">
                  <span className="settings-toggle-thumb" />
                </span>
              </span>
            </span>
          </label>
        </div>
      </section>

      <section className="profile-section" aria-label="Sleep schedule">
        <h2 className="profile-section-label">Schedule</h2>
        <div className="settings-card-padded">
          <div className="form-grid-responsive">
            <div>
              <label htmlFor="sleep-bedtime" className="form-label">Bedtime</label>
              <input
                id="sleep-bedtime"
                className="input font-mono-num"
                type="time"
                value={s.sleepTime || '23:00'}
                onChange={(e) => patch({ sleepTime: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="sleep-wake" className="form-label">Wake Time</label>
              <input
                id="sleep-wake"
                className="input font-mono-num"
                type="time"
                value={s.wakeTime || '06:00'}
                onChange={(e) => patch({ wakeTime: e.target.value })}
              />
            </div>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 12, lineHeight: 1.45 }}>
            Schedule applies automatically on this device when Sleep Mode Overlay is turned on.
          </p>
        </div>
      </section>
    </SettingSubpageShell>
  );
}
