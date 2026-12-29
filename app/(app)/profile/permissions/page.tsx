'use client';

import React, { useState, useCallback } from 'react';
import { ShieldCheck, Undo2, Trash2, Brain, History, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';
import { useApp } from '@/lib/app-context';
import {
  BUDDY_PERMISSION_DOMAINS,
  PERMISSION_LEVEL_LABELS,
  clearBuddyActivity,
  clearBuddyMemory,
  loadBuddyActivity,
  loadBuddyMemory,
  loadBuddyPermissions,
  saveBuddyMemory,
  saveBuddyPermissions,
  type BuddyActivityEntry,
  type BuddyMemoryState,
  type BuddyPermissionDomain,
  type BuddyPermissionLevel,
  type BuddyPermissionsMap,
} from '@/lib/buddy-permissions';
import { undoBuddyActivity } from '@/lib/buddy-client-actions';

const WRITE_LEVELS: BuddyPermissionLevel[] = ['disabled', 'read_only', 'ask_before_changes', 'allow_routine'];
const READ_LEVELS: BuddyPermissionLevel[] = ['disabled', 'read_only'];

export default function BuddyPermissionsPage() {
  const app = useApp();
  const [permissions, setPermissions] = useState<BuddyPermissionsMap>(() => loadBuddyPermissions());
  const [memory, setMemory] = useState<BuddyMemoryState>(() => loadBuddyMemory());
  const [activity, setActivity] = useState<BuddyActivityEntry[]>(() => loadBuddyActivity());
  const [savedFlash, setSavedFlash] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const flashSaved = useCallback((msg?: string) => {
    setSavedFlash(true);
    if (msg) setNotice(msg);
    setTimeout(() => setSavedFlash(false), 1800);
    if (msg) setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 2800);
  }, []);

  const handlePermissionChange = (domain: BuddyPermissionDomain, level: BuddyPermissionLevel) => {
    const next = { ...permissions, [domain]: level };
    setPermissions(next);
    saveBuddyPermissions(next);
    flashSaved();
  };

  const handleToggleMemory = () => {
    const next: BuddyMemoryState = { ...memory, enabled: !memory.enabled };
    setMemory(next);
    saveBuddyMemory(next);
    flashSaved(next.enabled ? 'Personalization memory enabled.' : 'Personalization memory paused.');
  };

  const handleClearMemory = () => {
    const cleared = clearBuddyMemory(memory.enabled);
    setMemory(cleared);
    flashSaved('Saved conversation memory cleared.');
  };

  const handleClearActivity = () => {
    clearBuddyActivity();
    setActivity([]);
    flashSaved('AI action history cleared.');
  };

  const handleUndo = (entry: BuddyActivityEntry) => {
    if (!entry.undoSnapshot) return;
    const res = undoBuddyActivity(entry.id, entry.undoSnapshot, {
      data: app.data,
      addTask: app.addTask,
      updateTask: app.updateTask,
      completeTask: app.completeTask,
      deleteTask: app.deleteTask,
      addNote: app.addNote,
      updateNote: app.updateNote,
      deleteNote: app.deleteNote,
      addAttendance: app.addAttendance,
      setSubjectAttendanceTotal: app.setSubjectAttendanceTotal,
      removeSubjectAttendanceTotal: app.removeSubjectAttendanceTotal,
      setCgpaSemesters: app.setCgpaSemesters,
      updateSettings: app.updateSettings,
      addFlashcard: app.addFlashcard,
      deleteFlashcard: app.deleteFlashcard,
      addStudySession: app.addStudySession,
      importAllData: app.importAllData,
    });
    setActivity(loadBuddyActivity());
    flashSaved(res.message);
  };

  return (
    <SettingSubpageShell
      title="Buddy AI Permissions"
      subtitle="Control what Buddy AI can read, modify, remember, and undo"
      backHref="/profile"
      saved={savedFlash}
    >
      {notice && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: 'rgba(29, 92, 229, 0.1)',
            border: '1px solid rgba(29, 92, 229, 0.25)',
            color: 'var(--text-primary)',
            fontSize: 12.5,
            fontWeight: 600,
          }}
        >
          {notice}
        </div>
      )}

      {/* Safety Notice */}
      <section
        style={{
          padding: 14,
          borderRadius: 16,
          background: 'rgba(29, 92, 229, 0.08)',
          border: '1px solid rgba(29, 92, 229, 0.2)',
          display: 'flex',
          gap: 10,
          alignItems: 'flex-start',
        }}
      >
        <ShieldCheck size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.45, color: 'var(--text-secondary)' }}>
          Buddy AI only accesses data stored for your active student profile. Sensitive, bulk,
          destructive, and ambiguous actions <strong>always require confirmation</strong> even when
          routine changes are allowed. Official SIT college records are never modified.
        </p>
      </section>

      {/* Per-domain permission controls */}
      <section className="profile-section" aria-label="Tool permissions">
        <h2 className="profile-section-label">Data &amp; Action Permissions</h2>
        <div className="settings-card" style={{ padding: 6 }}>
          {BUDDY_PERMISSION_DOMAINS.map((meta, idx) => {
            const levels = meta.supportsWrite ? WRITE_LEVELS : READ_LEVELS;
            const current = levels.includes(permissions[meta.id])
              ? permissions[meta.id]
              : meta.defaultLevel;
            return (
              <div
                key={meta.id}
                style={{
                  padding: '12px 10px',
                  borderBottom:
                    idx < BUDDY_PERMISSION_DOMAINS.length - 1 ? '1px solid var(--border)' : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {meta.label}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', lineHeight: 1.35 }}>
                      {meta.description}
                    </div>
                  </div>
                  <select
                    aria-label={`${meta.label} permission`}
                    value={current}
                    onChange={(e) => handlePermissionChange(meta.id, e.target.value as BuddyPermissionLevel)}
                    style={{
                      height: 36,
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                      fontSize: 12.5,
                      fontWeight: 600,
                      padding: '0 10px',
                      outline: 'none',
                      minWidth: 168,
                    }}
                  >
                    {levels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {PERMISSION_LEVEL_LABELS[lvl]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Personalization Memory */}
      <section className="profile-section" aria-label="Personalization memory">
        <h2 className="profile-section-label">Personalization Memory</h2>
        <div className="settings-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <span className="settings-row-icon" style={{ background: '#EDE9FE', color: '#7C3AED' }}>
                <Brain size={18} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Remember Study Context
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                  Keeps recent subject and language context on this device
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleMemory}
              style={{
                padding: '7px 14px',
                borderRadius: 999,
                border: 'none',
                background: memory.enabled ? 'var(--accent)' : 'var(--bg-elevated)',
                color: memory.enabled ? '#FFFFFF' : 'var(--text-secondary)',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {memory.enabled ? 'Enabled' : 'Paused'}
            </button>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--bg-base)',
              border: '1px solid var(--border)',
              fontSize: 12,
              color: 'var(--text-secondary)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span>
              Last subject:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {memory.lastSubjectId || 'None saved'}
              </strong>
              {' · '}
              Notes stored:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{memory.notes.length}</strong>
            </span>
            <button
              type="button"
              onClick={handleClearMemory}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '5px 10px',
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--bg-surface)',
                color: '#DC2626',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Trash2 size={12} /> Clear Memory
            </button>
          </div>
        </div>
      </section>

      {/* Recent AI Action History with Undo */}
      <section className="profile-section" aria-label="AI action history">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="profile-section-label" style={{ margin: 0 }}>
            Recent AI Action History
          </h2>
          {activity.length > 0 && (
            <button
              type="button"
              onClick={handleClearActivity}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-tertiary)',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Clear Log
            </button>
          )}
        </div>

        <div className="settings-card" style={{ padding: 12 }}>
          {activity.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-tertiary)', fontSize: 12.5, padding: '8px 4px' }}>
              <History size={16} />
              <span>No Buddy AI actions recorded yet.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {activity.slice(0, 25).map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    padding: '10px 11px',
                    borderRadius: 11,
                    background: 'var(--bg-base)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {entry.status === 'executed' && <CheckCircle2 size={13} color="#0DA352" />}
                      {entry.status === 'failed' && <AlertTriangle size={13} color="#DC2626" />}
                      {entry.status === 'undone' && <Undo2 size={13} color="var(--text-tertiary)" />}
                      {entry.status === 'cancelled' && <XCircle size={13} color="var(--text-tertiary)" />}
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {entry.summary}
                      </span>
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', marginTop: 2 }}>
                      {entry.domain} · {entry.status} · {new Date(entry.createdAt).toLocaleString()}
                      {entry.error ? ` — ${entry.error}` : ''}
                    </div>
                  </div>
                  {entry.status === 'executed' && entry.undoSnapshot && (
                    <button
                      type="button"
                      onClick={() => handleUndo(entry)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '5px 10px',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <Undo2 size={12} /> Undo
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </SettingSubpageShell>
  );
}
