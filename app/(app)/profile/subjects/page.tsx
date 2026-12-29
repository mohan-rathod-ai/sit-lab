'use client';

import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  BookOpen,
  FlaskConical,
  X,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SUBJECTS, type Subject } from '@/lib/timetable-data';
import type { CustomSubject, SubjectCategory } from '@/lib/store';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

const COLOR_OPTIONS = [
  '#1D5CE5',
  '#059669',
  '#7C3AED',
  '#EA580C',
  '#0284C7',
  '#DC2626',
  '#DB2777',
  '#475569',
];

function isLabSubject(subject: Subject): boolean {
  return (
    subject.id.toLowerCase().includes('lab') ||
    subject.name.toLowerCase().includes('laboratory')
  );
}

interface UnifiedSubjectRow {
  id: string;
  name: string;
  shortName: string;
  code: string;
  faculty: string;
  room: string;
  type: SubjectCategory;
  colorHex: string;
  isCustom: boolean;
  hasOverride: boolean;
  rawBuiltIn?: Subject;
  rawCustom?: CustomSubject;
}

export default function SubjectsSettingsPage() {
  const {
    data,
    updateSubjectOverride,
    clearSubjectOverride,
    addCustomSubject,
    updateCustomSubject,
    deleteCustomSubject,
  } = useApp();

  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<UnifiedSubjectRow | null>(null);
  const [addingOpen, setAddingOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<CustomSubject | null>(null);
  const [confirmResetBuiltIn, setConfirmResetBuiltIn] = useState<Subject | null>(null);

  // Shared modal form fields
  const [formName, setFormName] = useState('');
  const [formShort, setFormShort] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formFaculty, setFormFaculty] = useState('');
  const [formRoom, setFormRoom] = useState('');
  const [formType, setFormType] = useState<SubjectCategory>('theory');
  const [formColor, setFormColor] = useState(COLOR_OPTIONS[0]);
  const [formError, setFormError] = useState('');

  const allSubjects = useMemo<UnifiedSubjectRow[]>(() => {
    const builtIns: UnifiedSubjectRow[] = Object.values(SUBJECTS).map((sub) => {
      const ov = data.settings.subjectOverrides?.[sub.id] ?? {};
      const hasOverride = Boolean(ov.shortName || ov.faculty || ov.room);
      return {
        id: sub.id,
        name: sub.name,
        shortName: ov.shortName ?? sub.shortName,
        code: sub.code,
        faculty: ov.faculty ?? sub.faculty,
        room: ov.room ?? sub.room,
        type: isLabSubject(sub) ? 'lab' : 'theory',
        colorHex: sub.colorHex,
        isCustom: false,
        hasOverride,
        rawBuiltIn: sub,
      };
    });

    const customs: UnifiedSubjectRow[] = (data.customSubjects ?? []).map((cs) => ({
      id: cs.id,
      name: cs.name,
      shortName: cs.shortName,
      code: cs.code,
      faculty: cs.faculty,
      room: cs.room,
      type: cs.type,
      colorHex: cs.colorHex,
      isCustom: true,
      hasOverride: false,
      rawCustom: cs,
    }));

    return [...builtIns, ...customs];
  }, [data.settings.subjectOverrides, data.customSubjects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allSubjects;
    return allSubjects.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.faculty.toLowerCase().includes(q) ||
        s.room.toLowerCase().includes(q)
    );
  }, [allSubjects, query]);

  const theorySubjects = filtered.filter((s) => s.type === 'theory');
  const labSubjects = filtered.filter((s) => s.type === 'lab');

  const openAdd = () => {
    setEditing(null);
    setFormName('');
    setFormShort('');
    setFormCode('');
    setFormFaculty('');
    setFormRoom('');
    setFormType('theory');
    setFormColor(COLOR_OPTIONS[0]);
    setFormError('');
    setAddingOpen(true);
  };

  const openEdit = (row: UnifiedSubjectRow) => {
    setAddingOpen(false);
    setEditing(row);
    setFormName(row.name);
    setFormShort(row.shortName);
    setFormCode(row.code);
    setFormFaculty(row.faculty);
    setFormRoom(row.room);
    setFormType(row.type);
    setFormColor(row.colorHex);
    setFormError('');
  };

  const closeModal = () => {
    setAddingOpen(false);
    setEditing(null);
    setFormError('');
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing && !editing.isCustom && editing.rawBuiltIn) {
      if (!formShort.trim()) {
        setFormError('Display name cannot be empty.');
        return;
      }
      const updates: Record<string, string> = {};
      if (formShort.trim() !== editing.rawBuiltIn.shortName) updates.shortName = formShort.trim();
      if (formFaculty.trim() !== editing.rawBuiltIn.faculty) updates.faculty = formFaculty.trim();
      if (formRoom.trim() !== editing.rawBuiltIn.room) updates.room = formRoom.trim();
      if (Object.keys(updates).length === 0) {
        clearSubjectOverride(editing.id);
      } else {
        updateSubjectOverride(editing.id, updates);
      }
      closeModal();
      return;
    }

    if (!formName.trim()) {
      setFormError('Subject name is required.');
      return;
    }
    const shortVal = formShort.trim() || formName.trim().slice(0, 18);
    if (editing && editing.isCustom) {
      updateCustomSubject(editing.id, {
        name: formName.trim(),
        shortName: shortVal,
        code: formCode.trim().toUpperCase(),
        faculty: formFaculty.trim() || 'TBA',
        room: formRoom.trim() || 'TBA',
        type: formType,
        colorHex: formColor,
      });
    } else {
      addCustomSubject({
        name: formName.trim(),
        shortName: shortVal,
        code: formCode.trim().toUpperCase(),
        faculty: formFaculty.trim() || 'TBA',
        room: formRoom.trim() || 'TBA',
        type: formType,
        colorHex: formColor,
        icon: formType === 'lab' ? '🧪' : '📘',
      });
    }
    closeModal();
  };

  const renderGroup = (title: string, items: UnifiedSubjectRow[], emptyText: string) => (
    <section className="profile-section" aria-label={title}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 4px',
        }}
      >
        <h2 className="profile-section-label" style={{ padding: 0 }}>
          {title}
        </h2>
        <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)' }}>
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <div
          className="settings-card-padded"
          style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-tertiary)' }}
        >
          {emptyText}
        </div>
      ) : (
        <div className="settings-card">
          {items.map((item) => {
            const Icon = item.type === 'lab' ? FlaskConical : BookOpen;
            const metaLine = [item.code, item.faculty, item.room].filter(Boolean).join(' · ');
            return (
              <div key={item.id} className="settings-row-v2" style={{ cursor: 'default' }}>
                <span
                  className="settings-row-icon"
                  style={{
                    background: `${item.colorHex}1A`,
                    color: item.colorHex,
                  }}
                >
                  <Icon size={18} strokeWidth={2} />
                </span>

                <div className="settings-row-body">
                  <div className="settings-row-title">
                    {item.shortName}
                    {item.isCustom ? ' · Custom' : item.hasOverride ? ' · Edited' : ''}
                  </div>
                  <div className="settings-row-desc">{metaLine || 'Faculty and room not set'}</div>
                </div>

                <div className="settings-row-trailing">
                  {item.isCustom && item.rawCustom && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(item.rawCustom!)}
                      aria-label={`Remove ${item.shortName}`}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        border: 'none',
                        background: 'transparent',
                        color: '#DC2626',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                  {!item.isCustom && item.hasOverride && item.rawBuiltIn && (
                    <button
                      type="button"
                      onClick={() => setConfirmResetBuiltIn(item.rawBuiltIn!)}
                      aria-label={`Reset ${item.shortName}`}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-tertiary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <RotateCcw size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`Edit ${item.shortName}`}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      border: 'none',
                      background: 'var(--bg-elevated)',
                      color: 'var(--accent)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  const modalOpen = addingOpen || Boolean(editing);
  const editingBuiltIn = Boolean(editing && !editing.isCustom);

  return (
    <SettingSubpageShell
      title="My Subjects"
      subtitle="Theory and laboratory courses on this device"
      headerAction={
        <button
          type="button"
          onClick={openAdd}
          aria-label="Add subject"
          style={{
            minHeight: 44,
            padding: '0 12px',
            borderRadius: 12,
            border: 'none',
            background: 'var(--accent)',
            color: '#FFFFFF',
            fontSize: 13,
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            cursor: 'pointer',
          }}
        >
          <Plus size={16} /> Add
        </button>
      }
    >
      {/* Search */}
      <div style={{ position: 'relative' }}>
        <Search
          size={17}
          color="var(--text-tertiary)"
          style={{
            position: 'absolute',
            left: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
          }}
        />
        <input
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search subject, code, faculty, or room"
          aria-label="Search subjects"
          style={{ paddingLeft: 42, borderRadius: 14 }}
        />
      </div>

      {renderGroup(
        'Theory Subjects',
        theorySubjects,
        query ? 'No matching theory subjects.' : 'No theory subjects yet.'
      )}

      {renderGroup(
        'Laboratory Subjects',
        labSubjects,
        query ? 'No matching laboratory subjects.' : 'No laboratory subjects yet.'
      )}

      <p style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5, padding: '0 4px' }}>
        Edits to built-in subjects override display names, faculty, and classrooms on this device only while keeping timetable, attendance, and task links intact.
      </p>

      {/* Add / Edit Subject Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={editingBuiltIn ? 'Edit Built-in Subject' : editing ? 'Edit Custom Subject' : 'Add Custom Subject'}
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 440 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h2 className="font-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
                {editingBuiltIn ? 'Override Subject' : editing ? 'Edit Subject' : 'Add Subject'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close dialog"
                className="icon-btn-touch"
                style={{ width: 38, height: 38, minWidth: 38, boxShadow: 'none' }}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSaveModal} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {!editingBuiltIn && (
                <>
                  <div>
                    <label htmlFor="sub-name" className="form-label">Subject Name</label>
                    <input
                      id="sub-name"
                      className="input"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="e.g., Machine Learning Fundamentals"
                      autoFocus
                    />
                  </div>

                  <div className="form-grid-responsive">
                    <div>
                      <label htmlFor="sub-type" className="form-label">Category</label>
                      <select
                        id="sub-type"
                        className="input"
                        value={formType}
                        onChange={(e) => setFormType(e.target.value as SubjectCategory)}
                      >
                        <option value="theory">Theory</option>
                        <option value="lab">Laboratory</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="sub-code" className="form-label">Course Code</label>
                      <input
                        id="sub-code"
                        className="input font-mono-num"
                        value={formCode}
                        onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                        placeholder="P5CI01"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="sub-short" className="form-label">Display Name</label>
                <input
                  id="sub-short"
                  className="input"
                  value={formShort}
                  onChange={(e) => setFormShort(e.target.value)}
                  placeholder="Short title shown in lists"
                  autoFocus={editingBuiltIn}
                />
              </div>

              <div className="form-grid-responsive">
                <div>
                  <label htmlFor="sub-faculty" className="form-label">Faculty</label>
                  <input
                    id="sub-faculty"
                    className="input"
                    value={formFaculty}
                    onChange={(e) => setFormFaculty(e.target.value)}
                    placeholder="Instructor name"
                  />
                </div>
                <div>
                  <label htmlFor="sub-room" className="form-label">Room / Lab</label>
                  <input
                    id="sub-room"
                    className="input"
                    value={formRoom}
                    onChange={(e) => setFormRoom(e.target.value)}
                    placeholder="CSL-002"
                  />
                </div>
              </div>

              {!editingBuiltIn && (
                <div>
                  <span className="form-label">Color</span>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    {COLOR_OPTIONS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setFormColor(hex)}
                        aria-label={`Select color ${hex}`}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          background: hex,
                          border: 'none',
                          cursor: 'pointer',
                          outline: formColor === hex ? `2.5px solid ${hex}` : 'none',
                          outlineOffset: 2,
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {formError && <p className="form-error">{formError}</p>}

              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <button type="button" onClick={closeModal} className="settings-btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" className="settings-btn-primary" style={{ flex: 1 }}>
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Remove custom subject?"
        description={
          confirmDelete
            ? `Remove "${confirmDelete.shortName}" from your subjects list?`
            : ''
        }
        confirmLabel="Remove"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteCustomSubject(confirmDelete.id);
          setConfirmDelete(null);
        }}
      />

      <ConfirmModal
        open={Boolean(confirmResetBuiltIn)}
        title="Reset subject details?"
        description={
          confirmResetBuiltIn
            ? `Restore default display name, faculty, and room for ${confirmResetBuiltIn.shortName}?`
            : ''
        }
        confirmLabel="Reset"
        danger
        onCancel={() => setConfirmResetBuiltIn(null)}
        onConfirm={() => {
          if (confirmResetBuiltIn) clearSubjectOverride(confirmResetBuiltIn.id);
          setConfirmResetBuiltIn(null);
        }}
      />
    </SettingSubpageShell>
  );
}
