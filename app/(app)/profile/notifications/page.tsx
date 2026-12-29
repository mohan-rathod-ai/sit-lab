'use client';

import { useState, useRef } from 'react';
import { Bell, Upload, Trash2, Play } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

export default function NotificationsSettingsPage() {
  const { data, updateSettings } = useApp();
  const s = data.settings;
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const patch = (updates: Partial<typeof s>) => {
    updateSettings(updates);
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };

  const canNotify = typeof window !== 'undefined' && 'Notification' in window;
  const permission = canNotify ? Notification.permission : 'default';

  const requestPermission = async () => {
    if (!canNotify) {
      setMsg('This browser does not support notifications.');
      return;
    }
    const res = await Notification.requestPermission();
    patch({ notificationsPermission: res as 'granted' | 'denied' | 'default' });
    setMsg(
      res === 'granted'
        ? 'Browser notifications enabled.'
        : 'Notifications were blocked by the browser.'
    );
  };

  const handleUploadSound = (file: File) => {
    if (file.size > 1_000_000) {
      setMsg('Please pick an audio clip smaller than 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      patch({
        sounds: {
          ...s.sounds,
          notifSoundBase64: reader.result as string,
          notifSoundName: file.name,
          notifSoundType: file.type,
        },
      });
      setMsg(`Saved tone: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  const playTone = () => {
    if (!s.sounds?.notifSoundBase64) return;
    const audio = new Audio(s.sounds.notifSoundBase64);
    audio.play().catch(() => setMsg('Tap the page first to allow audio playback.'));
  };

  return (
    <SettingSubpageShell
      title="Notifications"
      subtitle="Class alerts, lead times, and tones"
      saved={saved}
    >
      <section className="profile-section" aria-label="Notification controls">
        <h2 className="profile-section-label">Alerts</h2>
        <div className="settings-card">
          <label className="settings-row-v2 no-icon">
            <span className="settings-row-body">
              <span className="settings-row-title">Enable Reminders</span>
              <span className="settings-row-desc">Class and assignment reminder alerts</span>
            </span>
            <span className="settings-row-trailing">
              <span className="settings-toggle">
                <input
                  type="checkbox"
                  checked={s.notificationsEnabled !== false}
                  onChange={(e) => patch({ notificationsEnabled: e.target.checked })}
                />
                <span className="settings-toggle-track">
                  <span className="settings-toggle-thumb" />
                </span>
              </span>
            </span>
          </label>

          <div className="settings-row-v2 no-icon" style={{ cursor: 'default' }}>
            <span className="settings-row-body">
              <span className="settings-row-title">Browser Permission</span>
              <span className="settings-row-desc" style={{ textTransform: 'capitalize' }}>
                {permission}
              </span>
            </span>
            {permission !== 'granted' && (
              <span className="settings-row-trailing">
                <button
                  type="button"
                  onClick={requestPermission}
                  className="settings-btn-secondary"
                  style={{ minHeight: 40, padding: '0 12px', fontSize: 12.5 }}
                >
                  <Bell size={14} /> Allow
                </button>
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="profile-section" aria-label="Reminder timing">
        <h2 className="profile-section-label">Timing</h2>
        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <label htmlFor="notif-class-lead" className="form-label" style={{ marginBottom: 0 }}>
                Class Reminder Lead Time
              </label>
              <span className="tabular-nums font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>
                {s.classReminderMinutes || 15} min
              </span>
            </div>
            <input
              id="notif-class-lead"
              type="range"
              min={5}
              max={60}
              step={5}
              value={s.classReminderMinutes || 15}
              onChange={(e) => patch({ classReminderMinutes: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <label htmlFor="notif-task-lead" className="form-label" style={{ marginBottom: 0 }}>
                Default Task Reminder
              </label>
              <span className="tabular-nums font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>
                {s.defaultReminderMinutes || 30} min
              </span>
            </div>
            <input
              id="notif-task-lead"
              type="range"
              min={10}
              max={120}
              step={10}
              value={s.defaultReminderMinutes || 30}
              onChange={(e) => patch({ defaultReminderMinutes: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
          </div>
        </div>
      </section>

      <section className="profile-section" aria-label="Notification tone">
        <h2 className="profile-section-label">Sound</h2>
        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {s.sounds?.notifSoundName || 'Using default device tone'}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUploadSound(file);
              e.target.value = '';
            }}
          />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="settings-btn-secondary"
            >
              <Upload size={15} /> Upload Tone
            </button>
            {s.sounds?.notifSoundBase64 && (
              <>
                <button
                  type="button"
                  onClick={playTone}
                  className="icon-btn-touch"
                  aria-label="Preview tone"
                >
                  <Play size={16} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      sounds: {
                        ...s.sounds,
                        notifSoundBase64: undefined,
                        notifSoundName: undefined,
                        notifSoundType: undefined,
                      },
                    })
                  }
                  className="icon-btn-touch"
                  aria-label="Remove custom tone"
                >
                  <Trash2 size={16} color="#DC2626" />
                </button>
              </>
            )}
          </div>
          {msg && <p style={{ fontSize: 12, color: 'var(--accent)' }}>{msg}</p>}
        </div>
      </section>
    </SettingSubpageShell>
  );
}
