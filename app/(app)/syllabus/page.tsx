'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SUBJECTS } from '@/lib/timetable-data';
import { CompactHeader } from '@/components/ui/CompactHeader';

export default function SyllabusPage() {
  const { data, isLoaded, toggleSyllabusModule, addSyllabusModule, deleteSyllabusModule } = useApp();
  const modules = data.syllabusModules || [];
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [newSubject, setNewSubject] = useState<string>('DS');
  const [newModNum, setNewModNum] = useState<number>(1);
  const [newTitle, setNewTitle] = useState('');

  const subjectKeys = useMemo(() => {
    const keys = new Set<string>(Object.keys(SUBJECTS));
    modules.forEach((m) => keys.add(m.subjectId));
    return Array.from(keys);
  }, [modules]);

  const totalDone = modules.filter((m) => m.completed).length;
  const overallPct = modules.length > 0 ? Math.round((totalDone / modules.length) * 100) : 0;

  const grouped = useMemo(() => {
    const map = new Map<string, typeof modules>();
    for (const mod of modules) {
      if (selectedSubject !== 'ALL' && mod.subjectId !== selectedSubject) continue;
      const list = map.get(mod.subjectId) || [];
      list.push(mod);
      map.set(mod.subjectId, list);
    }
    return Array.from(map.entries()).map(([subId, items]) => ({
      subId,
      items: [...items].sort((a, b) => a.moduleNumber - b.moduleNumber),
    }));
  }, [modules, selectedSubject]);

  const handleAdd = () => {
    if (!newTitle.trim()) return;
    addSyllabusModule({
      subjectId: newSubject,
      moduleNumber: Math.max(1, Number(newModNum) || 1),
      title: newTitle.trim(),
      completed: false,
    });
    setNewTitle('');
  };

  if (!isLoaded) {
    return (
      <div className="screen screen-narrow">
        <div className="skeleton" style={{ height: 100, borderRadius: 20 }} />
      </div>
    );
  }

  return (
    <div className="screen screen-narrow" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CompactHeader
        eyebrow="Exam Readiness"
        title="Syllabus Tracker"
        subtitle={`${totalDone}/${modules.length} modules done · ${overallPct}% ready`}
        backHref="/home"
      />

      {/* Overall Progress */}
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
            Overall Progress
          </span>
          <span className="tabular-nums font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>
            {overallPct}%
          </span>
        </div>
        <div style={{ height: 7, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${overallPct}%`, background: 'var(--accent)', borderRadius: 999 }} />
        </div>
      </div>

      {/* Add Module Form */}
      <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>Add Module / Topic</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 70px', gap: 8 }}>
          <select className="input" value={newSubject} onChange={(e) => setNewSubject(e.target.value)}>
            {subjectKeys.map((k) => (
              <option key={k} value={k}>{SUBJECTS[k as keyof typeof SUBJECTS]?.shortName || k}</option>
            ))}
          </select>
          <input
            className="input tabular-nums"
            type="number"
            min={1}
            max={12}
            value={newModNum}
            onChange={(e) => setNewModNum(Number(e.target.value))}
            aria-label="Module number"
          />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            placeholder="Topic or module title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!newTitle.trim()}
            style={{
              minHeight: 44,
              padding: '0 14px',
              borderRadius: 12,
              border: 'none',
              background: !newTitle.trim() ? 'var(--bg-elevated)' : 'var(--accent)',
              color: !newTitle.trim() ? 'var(--text-tertiary)' : '#FFFFFF',
              fontSize: 13,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: !newTitle.trim() ? 'not-allowed' : 'pointer',
            }}
          >
            <Plus size={15} /> Add
          </button>
        </div>
      </div>

      {/* Subject Filter */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
        <button
          type="button"
          onClick={() => setSelectedSubject('ALL')}
          style={{
            minHeight: 36,
            padding: '0 12px',
            borderRadius: 999,
            border: `1px solid ${selectedSubject === 'ALL' ? 'var(--accent)' : 'var(--border)'}`,
            background: selectedSubject === 'ALL' ? 'var(--accent)' : 'var(--bg-surface)',
            color: selectedSubject === 'ALL' ? '#FFFFFF' : 'var(--text-secondary)',
            fontSize: 12,
            fontWeight: 600,
            whiteSpace: 'nowrap',
            cursor: 'pointer',
          }}
        >
          All
        </button>
        {subjectKeys.map((k) => {
          if (!modules.some((m) => m.subjectId === k)) return null;
          const active = selectedSubject === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setSelectedSubject(k)}
              style={{
                minHeight: 36,
                padding: '0 12px',
                borderRadius: 999,
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                background: active ? 'var(--accent)' : 'var(--bg-surface)',
                color: active ? '#FFFFFF' : 'var(--text-secondary)',
                fontSize: 12,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {SUBJECTS[k as keyof typeof SUBJECTS]?.shortName || k}
            </button>
          );
        })}
      </div>

      {/* Modules Grouped by Subject */}
      {grouped.map(({ subId, items }) => {
        const done = items.filter((m) => m.completed).length;
        const pct = Math.round((done / items.length) * 100);
        const name = SUBJECTS[subId as keyof typeof SUBJECTS]?.name || subId;
        return (
          <section key={subId} className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="font-display" style={{ fontSize: 14.5, fontWeight: 700 }}>{name}</h2>
              <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 700, color: pct === 100 ? '#10B981' : 'var(--accent)' }}>
                {done}/{items.length} ({pct}%)
              </span>
            </div>
            <div style={{ height: 4, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${pct}%`, background: pct === 100 ? '#10B981' : 'var(--accent)', borderRadius: 999 }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {items.map((mod) => (
                <div
                  key={mod.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    minHeight: 44,
                    padding: '4px 6px',
                    borderRadius: 10,
                    background: mod.completed ? 'rgba(16,185,129,0.08)' : 'transparent',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleSyllabusModule(mod.id)}
                    aria-label={`Mark module ${mod.moduleNumber} ${mod.completed ? 'incomplete' : 'complete'}`}
                    style={{
                      width: 34,
                      height: 34,
                      border: 'none',
                      background: 'transparent',
                      color: mod.completed ? '#10B981' : 'var(--text-tertiary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {mod.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                  </button>
                  <span
                    style={{
                      flex: 1,
                      fontSize: 13,
                      color: mod.completed ? 'var(--text-tertiary)' : 'var(--text-primary)',
                      textDecoration: mod.completed ? 'line-through' : 'none',
                    }}
                  >
                    <strong>M{mod.moduleNumber}:</strong> {mod.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteSyllabusModule(mod.id)}
                    aria-label="Delete module"
                    style={{
                      width: 32,
                      height: 32,
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-tertiary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
