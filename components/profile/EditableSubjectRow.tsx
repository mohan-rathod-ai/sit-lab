'use client';
/**
 * ClassFlow AI — Editable Subject Row
 * Allows students to override subject short name, faculty, and room
 * Changes are local-only (per device), do NOT affect the shared timetable.
 */
import { useState } from 'react';
import { Pencil, Check, X, RotateCcw } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { Subject } from '@/lib/timetable-data';

interface EditableSubjectRowProps {
  subject: Subject;
}

export function EditableSubjectRow({ subject }: EditableSubjectRowProps) {
  const { data, updateSubjectOverride, clearSubjectOverride } = useApp();
  const overrides = data.settings.subjectOverrides?.[subject.id] ?? {};

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(overrides.shortName ?? subject.shortName);
  const [draftFaculty, setDraftFaculty] = useState(overrides.faculty ?? subject.faculty);
  const [draftRoom, setDraftRoom] = useState(overrides.room ?? subject.room);
  const [saved, setSaved] = useState(false);

  const hasOverride = !!(overrides.shortName || overrides.faculty || overrides.room);
  const displayName = overrides.shortName ?? subject.shortName;
  const displayFaculty = overrides.faculty ?? subject.faculty;
  const displayRoom = overrides.room ?? subject.room;

  const startEdit = () => {
    setDraftName(overrides.shortName ?? subject.shortName);
    setDraftFaculty(overrides.faculty ?? subject.faculty);
    setDraftRoom(overrides.room ?? subject.room);
    setEditing(true);
  };

  const handleSave = () => {
    const updates: Record<string, string> = {};
    if (draftName.trim() && draftName.trim() !== subject.shortName) updates.shortName = draftName.trim();
    if (draftFaculty.trim() && draftFaculty.trim() !== subject.faculty) updates.faculty = draftFaculty.trim();
    if (draftRoom.trim() && draftRoom.trim() !== subject.room) updates.room = draftRoom.trim();

    if (Object.keys(updates).length > 0) {
      updateSubjectOverride(subject.id, updates);
    }
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    clearSubjectOverride(subject.id);
    setDraftName(subject.shortName);
    setDraftFaculty(subject.faculty);
    setDraftRoom(subject.room);
    setEditing(false);
  };

  const handleCancel = () => {
    setEditing(false);
    setDraftName(overrides.shortName ?? subject.shortName);
    setDraftFaculty(overrides.faculty ?? subject.faculty);
    setDraftRoom(overrides.room ?? subject.room);
  };

  return (
    <div style={{
      borderRadius: 'var(--radius-md)',
      border: `1px solid ${editing ? 'rgba(var(--accent-rgb),0.3)' : 'var(--border)'}`,
      background: editing
        ? 'rgba(var(--accent-rgb),0.04)'
        : hasOverride ? 'rgba(var(--accent-rgb),0.02)' : 'var(--bg-surface)',
      padding: '14px 16px',
      transition: 'all 0.2s ease',
    }}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: editing ? 12 : 0 }}>
        {/* Subject icon */}
        <div style={{
          width: 40, height: 40, borderRadius: 12, flexShrink: 0,
          background: subject.colorHex + '20',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18,
        }}>
          {subject.icon}
        </div>

        {/* Names */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {displayName}
            </div>
            {hasOverride && (
              <span style={{
                fontSize: 9, fontWeight: 700, padding: '1px 6px',
                background: 'rgba(var(--accent-rgb),0.12)', color: 'var(--accent)',
                borderRadius: 20, letterSpacing: '0.06em', flexShrink: 0,
              }}>
                EDITED
              </span>
            )}
            {saved && (
              <span style={{
                fontSize: 9, fontWeight: 700, padding: '1px 6px',
                background: '#10B98115', color: '#10B981',
                borderRadius: 20, letterSpacing: '0.06em', flexShrink: 0,
                animation: 'sticker-pop 0.3s cubic-bezier(0.34,1.56,0.64,1) both',
              }}>
                ✓ SAVED
              </span>
            )}
          </div>
          {!editing && (
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {displayFaculty} · {displayRoom}
            </div>
          )}
        </div>

        {/* Action buttons */}
        {!editing ? (
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            {hasOverride && (
              <button
                onClick={handleReset}
                title="Reset to default"
                style={{
                  width: 30, height: 30, borderRadius: 8,
                  background: '#EF444412', border: '1px solid #EF444425',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', color: '#EF4444',
                }}
              >
                <RotateCcw size={12} />
              </button>
            )}
            <button
              onClick={startEdit}
              style={{
                width: 30, height: 30, borderRadius: 8,
                background: 'rgba(var(--accent-rgb),0.1)', border: '1px solid rgba(var(--accent-rgb),0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: 'var(--accent)',
              }}
            >
              <Pencil size={12} />
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              onClick={handleCancel}
              style={{
                width: 30, height: 30, borderRadius: 8,
                background: 'var(--bg-base)', border: '1px solid var(--border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: 'var(--text-tertiary)',
              }}
            >
              <X size={12} />
            </button>
            <button
              onClick={handleSave}
              style={{
                width: 30, height: 30, borderRadius: 8,
                background: 'var(--accent)', border: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: 'white',
                boxShadow: '0 2px 8px rgba(var(--accent-rgb),0.35)',
              }}
            >
              <Check size={12} />
            </button>
          </div>
        )}
      </div>

      {/* Edit fields */}
      {editing && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div>
            <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: 4 }}>
              Display Name
            </label>
            <input
              className="input"
              value={draftName}
              onChange={e => setDraftName(e.target.value)}
              placeholder={subject.shortName}
              autoFocus
              style={{ fontSize: 13 }}
            />
          </div>
          <div>
            <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: 4 }}>
              Faculty
            </label>
            <input
              className="input"
              value={draftFaculty}
              onChange={e => setDraftFaculty(e.target.value)}
              placeholder={subject.faculty}
              style={{ fontSize: 13 }}
            />
          </div>
          <div>
            <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '0.06em', textTransform: 'uppercase', display: 'block', marginBottom: 4 }}>
              Room / Lab
            </label>
            <input
              className="input"
              value={draftRoom}
              onChange={e => setDraftRoom(e.target.value)}
              placeholder={subject.room}
              style={{ fontSize: 13 }}
            />
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4, padding: '8px 10px', background: 'var(--bg-base)', borderRadius: 8 }}>
            💡 These changes are saved on <strong>this device only</strong> and don&apos;t affect the shared class timetable.
          </div>
        </div>
      )}
    </div>
  );
}
