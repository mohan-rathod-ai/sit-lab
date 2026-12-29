'use client';

import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import type { CGPACourse, CGPASemester } from '@/lib/store';
import { CompactHeader } from '@/components/ui/CompactHeader';

const GRADE_POINTS = [
  { label: 'O (10)', value: 10 },
  { label: 'A+ (9)', value: 9 },
  { label: 'A (8)', value: 8 },
  { label: 'B+ (7)', value: 7 },
  { label: 'B (6)', value: 6 },
  { label: 'C (5)', value: 5 },
  { label: 'P (4)', value: 4 },
  { label: 'F (0)', value: 0 },
];

function calcSGPA(courses: CGPACourse[]): { sgpa: number; credits: number; points: number } {
  const valid = courses.filter((c) => c.credits > 0);
  const credits = valid.reduce((s, c) => s + c.credits, 0);
  const points = valid.reduce((s, c) => s + c.credits * c.gradePoint, 0);
  return { sgpa: credits > 0 ? points / credits : 0, credits, points };
}

export default function CGPAPage() {
  const { data, isLoaded, setCgpaSemesters } = useApp();
  const semesters = data.cgpaSemesters || [];
  const [targetCgpa, setTargetCgpa] = useState(8.5);
  const [nextSemCredits, setNextSemCredits] = useState(20);

  const overall = useMemo(() => {
    let totalCredits = 0;
    let totalPoints = 0;
    for (const sem of semesters) {
      const r = calcSGPA(sem.courses);
      totalCredits += r.credits;
      totalPoints += r.points;
    }
    return {
      cgpa: totalCredits > 0 ? totalPoints / totalCredits : 0,
      credits: totalCredits,
      points: totalPoints,
    };
  }, [semesters]);

  const neededSgpa = useMemo(() => {
    if (nextSemCredits <= 0) return null;
    const needed = (targetCgpa * (overall.credits + nextSemCredits) - overall.points) / nextSemCredits;
    return needed;
  }, [targetCgpa, nextSemCredits, overall]);

  const addSemester = () => {
    const next: CGPASemester = {
      id: `sem_${Date.now()}`,
      label: `Semester ${semesters.length + 1}`,
      courses: [{ id: `c_${Date.now()}`, name: 'Course 1', credits: 4, gradePoint: 9 }],
    };
    setCgpaSemesters([...semesters, next]);
  };

  const removeSemester = (semId: string) => {
    setCgpaSemesters(semesters.filter((s) => s.id !== semId));
  };

  const addCourse = (semId: string) => {
    setCgpaSemesters(
      semesters.map((s) =>
        s.id === semId
          ? {
              ...s,
              courses: [
                ...s.courses,
                { id: `c_${Date.now()}`, name: `Course ${s.courses.length + 1}`, credits: 3, gradePoint: 8 },
              ],
            }
          : s
      )
    );
  };

  const updateCourse = (semId: string, courseId: string, patch: Partial<CGPACourse>) => {
    setCgpaSemesters(
      semesters.map((s) =>
        s.id === semId
          ? {
              ...s,
              courses: s.courses.map((c) => (c.id === courseId ? { ...c, ...patch } : c)),
            }
          : s
      )
    );
  };

  const removeCourse = (semId: string, courseId: string) => {
    setCgpaSemesters(
      semesters.map((s) =>
        s.id === semId
          ? { ...s, courses: s.courses.filter((c) => c.id !== courseId) }
          : s
      )
    );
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
        eyebrow="10-Point Scale"
        title="CGPA Calculator"
        subtitle={`${overall.credits} total credits across ${semesters.length} semester${semesters.length === 1 ? '' : 's'}`}
        backHref="/home"
        action={
          <button
            type="button"
            onClick={addSemester}
            style={{
              minHeight: 40,
              padding: '0 12px',
              borderRadius: 12,
              background: '#FACC15',
              color: '#1E293B',
              border: 'none',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: 'pointer',
            }}
          >
            <Plus size={14} /> Sem
          </button>
        }
      />

      {/* Cumulative Summary + Target Estimator */}
      <div className="card" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
              Cumulative CGPA
            </div>
            <div className="font-display tabular-nums" style={{ fontSize: 32, fontWeight: 700, color: 'var(--accent)', lineHeight: 1.1 }}>
              {overall.credits > 0 ? overall.cgpa.toFixed(2) : '—'}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>Est. Percentage</div>
            <div className="font-display tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
              {overall.credits > 0 ? `${Math.max(0, Math.min(100, (overall.cgpa - 0.75) * 10)).toFixed(1)}%` : '—'}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 4 }}>
              Target CGPA
            </label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              className="input tabular-nums"
              value={targetCgpa}
              onChange={(e) => setTargetCgpa(Number(e.target.value))}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 4 }}>
              Next Sem Credits
            </label>
            <input
              type="number"
              min={1}
              max={40}
              className="input tabular-nums"
              value={nextSemCredits}
              onChange={(e) => setNextSemCredits(Number(e.target.value))}
            />
          </div>
        </div>

        {neededSgpa !== null && (
          <div style={{ fontSize: 12.5, color: neededSgpa > 10 ? '#EF4444' : 'var(--text-secondary)' }}>
            {neededSgpa > 10
              ? `Requires ${neededSgpa.toFixed(2)} SGPA next sem (above 10.0 cap).`
              : neededSgpa <= 0
              ? `You have already passed your target of ${targetCgpa.toFixed(1)}.`
              : `Aim for ${neededSgpa.toFixed(2)} SGPA next semester to hit ${targetCgpa.toFixed(1)} CGPA.`}
          </div>
        )}
      </div>

      {/* Semester Lists */}
      {semesters.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>No semesters yet</div>
          <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 4 }}>
            Tap &ldquo;+ Sem&rdquo; above to add courses and calculate SGPA / CGPA.
          </p>
        </div>
      ) : (
        semesters.map((sem) => {
          const stat = calcSGPA(sem.courses);
          return (
            <section key={sem.id} className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <h2 className="font-display" style={{ fontSize: 15.5, fontWeight: 700 }}>
                    {sem.label}
                  </h2>
                  <div className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                    SGPA {stat.sgpa.toFixed(2)} · {stat.credits} credits
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    onClick={() => addCourse(sem.id)}
                    style={{
                      minHeight: 36,
                      padding: '0 10px',
                      borderRadius: 10,
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                      fontSize: 12,
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={13} /> Course
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSemester(sem.id)}
                    aria-label={`Remove ${sem.label}`}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      border: 'none',
                      background: 'transparent',
                      color: '#EF4444',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sem.courses.map((course) => (
                  <div
                    key={course.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) 64px 92px 36px',
                      gap: 6,
                      alignItems: 'center',
                    }}
                  >
                    <input
                      className="input"
                      style={{ minHeight: 40, padding: '6px 9px', fontSize: 12.5 }}
                      value={course.name}
                      onChange={(e) => updateCourse(sem.id, course.id, { name: e.target.value })}
                      placeholder="Course"
                    />
                    <input
                      className="input tabular-nums"
                      style={{ minHeight: 40, padding: '6px 6px', fontSize: 12.5, textAlign: 'center' }}
                      type="number"
                      min={0}
                      max={10}
                      value={course.credits}
                      onChange={(e) => updateCourse(sem.id, course.id, { credits: Number(e.target.value) })}
                      aria-label="Credits"
                    />
                    <select
                      className="input tabular-nums"
                      style={{ minHeight: 40, padding: '6px 4px', fontSize: 12 }}
                      value={course.gradePoint}
                      onChange={(e) => updateCourse(sem.id, course.id, { gradePoint: Number(e.target.value) })}
                      aria-label="Grade"
                    >
                      {GRADE_POINTS.map((g) => (
                        <option key={g.value} value={g.value}>{g.label}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeCourse(sem.id, course.id)}
                      aria-label="Remove course"
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 9,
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
        })
      )}
    </div>
  );
}
