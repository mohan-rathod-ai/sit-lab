'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarCheck, ChevronRight } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

export default function CollegeSettingsPage() {
  const { data, updateSettings } = useApp();
  const s = data.settings;
  const [saved, setSaved] = useState(false);

  const patch = (updates: Partial<typeof s>) => {
    updateSettings(updates);
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };

  return (
    <SettingSubpageShell
      title="College & Academic Details"
      subtitle="Institute, branch, semester, and batch"
      saved={saved}
    >
      <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <label htmlFor="college-name" className="form-label">College / Institute</label>
          <input
            id="college-name"
            className="input"
            value={s.college || ''}
            onChange={(e) => patch({ college: e.target.value })}
          />
        </div>

        <div>
          <label htmlFor="college-dept" className="form-label">Department / Branch</label>
          <input
            id="college-dept"
            className="input"
            value={s.department || ''}
            onChange={(e) => patch({ department: e.target.value })}
          />
        </div>

        <div className="form-grid-responsive">
          <div>
            <label htmlFor="college-sem" className="form-label">Semester</label>
            <input
              id="college-sem"
              className="input"
              value={s.semester || ''}
              onChange={(e) => patch({ semester: e.target.value })}
              placeholder="V Semester"
            />
          </div>
          <div>
            <label htmlFor="college-sec" className="form-label">Section</label>
            <input
              id="college-sec"
              className="input"
              value={s.section || ''}
              onChange={(e) => patch({ section: e.target.value.toUpperCase() })}
              placeholder="M"
            />
          </div>
        </div>

        <div>
          <span className="form-label">Lab Batch / Group</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            {(['M1', 'M2'] as const).map((grp) => {
              const active = s.group === grp;
              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => patch({ group: grp })}
                  aria-pressed={active}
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
                  Batch {grp}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="college-portal" className="form-label">Student Portal URL</label>
          <input
            id="college-portal"
            className="input"
            type="url"
            value={s.portalUrl || ''}
            onChange={(e) => patch({ portalUrl: e.target.value })}
            placeholder="https://sims.sit.ac.in/parentsodd/"
          />
        </div>
      </div>

      <div className="settings-card">
        <Link href="/profile/attendance" prefetch={false} className="settings-row-v2">
          <span className="settings-row-icon" style={{ background: '#CCFBF1', color: '#0D9488' }}>
            <CalendarCheck size={18} />
          </span>
          <span className="settings-row-body">
            <span className="settings-row-title">Attendance Settings</span>
            <span className="settings-row-desc tabular-nums">Target: {s.targetAttendance || 75}%</span>
          </span>
          <span className="settings-row-trailing">
            <ChevronRight size={17} color="var(--text-tertiary)" />
          </span>
        </Link>
      </div>
    </SettingSubpageShell>
  );
}
