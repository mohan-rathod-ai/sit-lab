'use client';

import { useMemo, useRef, useState } from 'react';
import { Download, Upload, Trash2, HardDrive, ChevronRight } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

export default function DataBackupSettingsPage() {
  const { data, importAllData, resetAllData } = useApp();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const storageBytes = useMemo(() => {
    try {
      return new Blob([JSON.stringify(data)]).size;
    } catch {
      return 0;
    }
  }, [data]);

  const storageKb = (storageBytes / 1024).toFixed(1);
  const pct = Math.min(100, Math.round((storageBytes / (5 * 1024 * 1024)) * 100));

  const handleExport = () => {
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `classflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMessage({ ok: true, text: 'Backup downloaded as JSON.' });
    } catch {
      setMessage({ ok: false, text: 'Export failed.' });
    }
  };

  const handleImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object') {
          setMessage({ ok: false, text: 'Invalid backup file format.' });
          return;
        }
        const ok = importAllData(parsed);
        setMessage(
          ok
            ? { ok: true, text: 'Backup restored successfully.' }
            : { ok: false, text: 'Backup could not be imported.' }
        );
      } catch {
        setMessage({ ok: false, text: 'Could not parse JSON backup file.' });
      }
    };
    reader.readAsText(file);
  };

  return (
    <SettingSubpageShell
      title="Data & Backup"
      subtitle="Export, restore, and device storage"
    >
      <div className="settings-card-padded">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
            <HardDrive size={17} color="var(--accent)" /> Local Storage Used
          </span>
          <span className="tabular-nums font-mono-num" style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent)' }}>
            {storageKb} KB
          </span>
        </div>
        <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${Math.max(2, pct)}%`, background: pct > 80 ? '#DC2626' : 'var(--accent)', borderRadius: 999 }} />
        </div>
        <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>
          {data.tasks.length} tasks · {data.notes.length} notes · {data.exams.length} exams · {data.flashcards.length} flashcards
        </div>
      </div>

      <section className="profile-section" aria-label="Backup actions">
        <h2 className="profile-section-label">Actions</h2>
        <div className="settings-card">
          <button type="button" onClick={handleExport} className="settings-row-v2">
            <span className="settings-row-icon" style={{ background: '#DBEAFE', color: '#1D5CE5' }}>
              <Download size={18} />
            </span>
            <span className="settings-row-body">
              <span className="settings-row-title">Export JSON Backup</span>
              <span className="settings-row-desc">Download notes, tasks, subjects, and settings</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </button>

          <input
            ref={importRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImport(file);
              e.target.value = '';
            }}
          />
          <button type="button" onClick={() => importRef.current?.click()} className="settings-row-v2">
            <span className="settings-row-icon" style={{ background: '#DCFCE7', color: '#059669' }}>
              <Upload size={18} />
            </span>
            <span className="settings-row-body">
              <span className="settings-row-title">Import JSON Backup</span>
              <span className="settings-row-desc">Restore from a previously exported file</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </button>

          <button type="button" onClick={() => setConfirmReset(true)} className="settings-row-v2">
            <span className="settings-row-icon" style={{ background: '#FEE2E2', color: '#DC2626' }}>
              <Trash2 size={18} />
            </span>
            <span className="settings-row-body">
              <span className="settings-row-title" style={{ color: '#DC2626' }}>Reset All Local Data</span>
              <span className="settings-row-desc">Restores default timetable and clears saved records</span>
            </span>
            <span className="settings-row-trailing">
              <ChevronRight size={17} color="var(--text-tertiary)" />
            </span>
          </button>
        </div>
      </section>

      {message && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: message.ok ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
            color: message.ok ? '#059669' : '#DC2626',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {message.text}
        </div>
      )}

      <ConfirmModal
        open={confirmReset}
        title="Reset all local data?"
        description="This permanently removes your tasks, notes, attendance totals, custom subjects, flashcards, CGPA entries, and saved settings from this device. Export a backup first if needed."
        confirmLabel="Reset Data"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetAllData();
          setConfirmReset(false);
          setMessage({ ok: true, text: 'All local data has been reset to defaults.' });
        }}
      />
    </SettingSubpageShell>
  );
}
