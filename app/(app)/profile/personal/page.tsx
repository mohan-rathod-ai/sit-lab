'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface PersonalDraft {
  name: string;
  usn: string;
  dob: string;
  year: string;
}

export default function PersonalSettingsPage() {
  const { data, isLoaded, updateSettings } = useApp();
  const router = useRouter();
  const s = data.settings;

  const initial: PersonalDraft = useMemo(
    () => ({
      name: s.name || '',
      usn: s.usn || '',
      dob: s.dob || '',
      year: s.year || '3rd Year',
    }),
    [s.name, s.usn, s.dob, s.year]
  );

  const [draft, setDraft] = useState<PersonalDraft>(initial);
  const [touched, setTouched] = useState<Partial<Record<keyof PersonalDraft, boolean>>>({});
  const [saved, setSaved] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  // Sync draft once data finishes loading from localStorage
  useEffect(() => {
    if (isLoaded) {
      setDraft({
        name: s.name || '',
        usn: s.usn || '',
        dob: s.dob || '',
        year: s.year || '3rd Year',
      });
    }
    // Only reset on initial load transition
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded]);

  const isDirty =
    draft.name !== initial.name ||
    draft.usn !== initial.usn ||
    draft.dob !== initial.dob ||
    draft.year !== initial.year;

  const errors = useMemo(() => {
    const e: Partial<Record<keyof PersonalDraft, string>> = {};
    if (!draft.name.trim()) {
      e.name = 'Full name is required.';
    } else if (draft.name.trim().length < 2) {
      e.name = 'Enter at least 2 characters.';
    }
    if (draft.usn.trim() && !/^[A-Z0-9-]{4,20}$/.test(draft.usn.trim())) {
      e.usn = 'Use 4–20 letters, numbers, or hyphens.';
    }
    if (draft.dob) {
      const dobTime = new Date(draft.dob).getTime();
      if (Number.isNaN(dobTime) || dobTime > Date.now()) {
        e.dob = 'Enter a valid past date of birth.';
      }
    }
    return e;
  }, [draft]);

  const hasErrors = Object.keys(errors).length > 0;

  // Warn browser tab close/refresh when unsaved changes exist
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const handleBack = () => {
    if (isDirty) {
      setConfirmLeave(true);
    } else {
      router.push('/profile');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, usn: true, dob: true, year: true });
    if (hasErrors) return;

    updateSettings({
      name: draft.name.trim(),
      usn: draft.usn.trim().toUpperCase(),
      dob: draft.dob,
      year: draft.year,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <SettingSubpageShell
      title="Personal Information"
      subtitle="Identity details stored on this device"
      saved={saved}
      onBack={handleBack}
    >
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }} noValidate>
        <div className="settings-card-padded">
          <div className="form-grid-responsive">
            <div>
              <label htmlFor="personal-name" className="form-label">
                Full Name
              </label>
              <input
                id="personal-name"
                className="input"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                placeholder="Your full name"
                autoComplete="name"
                aria-invalid={Boolean(touched.name && errors.name)}
              />
              {touched.name && errors.name && <p className="form-error">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="personal-usn" className="form-label">
                USN / Student ID
              </label>
              <input
                id="personal-usn"
                className="input font-mono-num"
                value={draft.usn}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, usn: e.target.value.toUpperCase() }))
                }
                onBlur={() => setTouched((t) => ({ ...t, usn: true }))}
                placeholder="1SI24CI035"
                autoComplete="off"
                aria-invalid={Boolean(touched.usn && errors.usn)}
              />
              {touched.usn && errors.usn && <p className="form-error">{errors.usn}</p>}
            </div>

            <div>
              <label htmlFor="personal-dob" className="form-label">
                Date of Birth
              </label>
              <input
                id="personal-dob"
                className="input"
                type="date"
                value={draft.dob}
                onChange={(e) => setDraft((d) => ({ ...d, dob: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, dob: true }))}
                aria-invalid={Boolean(touched.dob && errors.dob)}
              />
              {touched.dob && errors.dob && <p className="form-error">{errors.dob}</p>}
            </div>

            <div>
              <label htmlFor="personal-year" className="form-label">
                Academic Year
              </label>
              <select
                id="personal-year"
                className="input"
                value={draft.year}
                onChange={(e) => setDraft((d) => ({ ...d, year: e.target.value }))}
              >
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
              </select>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="settings-btn-primary"
          disabled={!isDirty || hasErrors}
        >
          <Save size={17} />
          <span>{isDirty ? 'Save Changes' : 'All Changes Saved'}</span>
        </button>

        {isDirty && (
          <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', textAlign: 'center' }}>
            You have unsaved changes.
          </p>
        )}
      </form>

      <ConfirmModal
        open={confirmLeave}
        title="Discard unsaved changes?"
        description="You edited your personal information without saving. Leave this page and discard those edits?"
        confirmLabel="Discard"
        danger
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false);
          router.push('/profile');
        }}
      />
    </SettingSubpageShell>
  );
}
