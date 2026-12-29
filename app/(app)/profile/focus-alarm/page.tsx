'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { Upload, Play, Trash2, Timer, ChevronRight } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

export default function FocusAlarmSettingsPage() {
  const { data, updateSettings } = useApp();
  const s = data.settings;
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const alarmFileRef = useRef<HTMLInputElement>(null);

  const patch = (updates: Partial<typeof s>) => {
    updateSettings(updates);
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };

  const handleUploadAlarm = (file: File) => {
    if (file.size > 1_200_000) {
      setMsg('Please choose an audio clip under 1.2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      patch({
        sounds: {
          ...s.sounds,
          alarmSoundBase64: reader.result as string,
          alarmSoundName: file.name,
          alarmSoundType: file.type,
        },
      });
      setMsg(`Saved alarm tone: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  return (
    <SettingSubpageShell
      title="Focus Mode and Alarm"
      subtitle="Study timer defaults and morning alarm"
      saved={saved}
    >
      <section className="profile-section" aria-label="Focus duration">
        <h2 className="profile-section-label">Focus Mode</h2>
        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="form-label" style={{ marginBottom: 0 }}>Default Focus Session</span>
            <span className="tabular-nums font-display" style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)' }}>
              {s.focusDurationMinutes || 25} min
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
            {[15, 25, 45, 60].map((mins) => {
              const active = (s.focusDurationMinutes || 25) === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => patch({ focusDurationMinutes: mins })}
                  className="tabular-nums"
                  style={{
                    minHeight: 44,
                    borderRadius: 12,
                    border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                    background: active ? 'var(--accent-light)' : 'var(--bg-base)',
                    color: active ? 'var(--accent)' : 'var(--text-primary)',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {mins}m
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="settings-card">
        <Link href="/focus" prefetch={false} className="settings-row-v2">
          <span className="settings-row-icon" style={{ background: '#FFEDD5', color: '#EA580C' }}>
            <Timer size={18} />
          </span>
          <span className="settings-row-body">
            <span className="settings-row-title">Start Focus Session</span>
            <span className="settings-row-desc">Open the distraction-free timer</span>
          </span>
          <span className="settings-row-trailing">
            <ChevronRight size={17} color="var(--text-tertiary)" />
          </span>
        </Link>
      </div>

      <section className="profile-section" aria-label="Morning alarm">
        <h2 className="profile-section-label">Morning Alarm</h2>
        <div className="settings-card">
          <label className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Enable Morning Alarm</span>
              <span className="settings-row-desc">
                Requires finishing your morning task to dismiss
              </span>
            </span>
            <span className="settings-row-trailing">
              <span className="settings-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(s.alarmEnabled)}
                  onChange={(e) => patch({ alarmEnabled: e.target.checked })}
                />
                <span className="settings-toggle-track">
                  <span className="settings-toggle-thumb" />
                </span>
              </span>
            </span>
          </label>

          <label className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Vibration</span>
              <span className="settings-row-desc">
                Vibrate when the alarm rings on supported phones
              </span>
            </span>
            <span className="settings-row-trailing">
              <span className="settings-toggle">
                <input
                  type="checkbox"
                  checked={s.alarmVibrationEnabled !== false}
                  onChange={(e) => patch({ alarmVibrationEnabled: e.target.checked })}
                />
                <span className="settings-toggle-track">
                  <span className="settings-toggle-thumb" />
                </span>
              </span>
            </span>
          </label>
        </div>

        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label htmlFor="alarm-time" className="form-label">Alarm Time</label>
            <input
              id="alarm-time"
              className="input font-mono-num"
              type="time"
              value={s.alarmTime || '06:30'}
              onChange={(e) => patch({ alarmTime: e.target.value })}
            />
          </div>

          <input
            ref={alarmFileRef}
            type="file"
            accept="audio/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUploadAlarm(file);
              e.target.value = '';
            }}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => alarmFileRef.current?.click()}
              className="settings-btn-secondary"
            >
              <Upload size={15} />
              <span>{s.sounds?.alarmSoundName ? 'Change Alarm Tone' : 'Custom Alarm Sound'}</span>
            </button>
            {s.sounds?.alarmSoundBase64 && (
              <>
                <button
                  type="button"
                  className="icon-btn-touch"
                  aria-label="Preview alarm sound"
                  onClick={() => {
                    const audio = new Audio(s.sounds.alarmSoundBase64);
                    audio.play().catch(() => setMsg('Tap again to preview audio.'));
                  }}
                >
                  <Play size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn-touch"
                  aria-label="Remove alarm sound"
                  onClick={() =>
                    patch({
                      sounds: {
                        ...s.sounds,
                        alarmSoundBase64: undefined,
                        alarmSoundName: undefined,
                        alarmSoundType: undefined,
                      },
                    })
                  }
                >
                  <Trash2 size={16} color="#DC2626" />
                </button>
              </>
            )}
          </div>
          {s.sounds?.alarmSoundName && (
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
              Active tone: {s.sounds.alarmSoundName}
            </p>
          )}
          {msg && <p style={{ fontSize: 12, color: 'var(--accent)' }}>{msg}</p>}
        </div>
      </section>
    </SettingSubpageShell>
  );
}
