'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Minus, RotateCcw, Sparkles, Loader2, X, Trash2 } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SUBJECTS } from '@/lib/timetable-data';
import { sendAIMessage } from '@/lib/ai-client';
import { CompactHeader } from '@/components/ui/CompactHeader';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

function calcAttendanceAdvice(present: number, total: number, targetPct: number) {
  const target = targetPct / 100;
  if (total <= 0) {
    return { pct: 0, status: 'empty' as const, message: 'Log classes to track attendance' };
  }
  const pct = (present / total) * 100;
  if (pct >= targetPct) {
    const canSkip = Math.max(0, Math.floor(present / target - total));
    return {
      pct,
      status: 'safe' as const,
      message:
        canSkip > 0
          ? `Safe to skip ${canSkip} class${canSkip === 1 ? '' : 'es'}`
          : 'On track — attend the next class to keep buffer',
    };
  }
  const needed = Math.max(1, Math.ceil((target * total - present) / (1 - target)));
  return {
    pct,
    status: 'low' as const,
    message: `Attend next ${needed} class${needed === 1 ? '' : 'es'} to reach ${targetPct}%`,
  };
}

export default function AttendancePage() {
  const { data, isLoaded, setSubjectAttendanceTotal, removeSubjectAttendanceTotal, updateSettings } = useApp();
  const targetPct = data.settings.targetAttendance || 75;
  const totals = data.attendanceTotals || {};

  const [newSubjectName, setNewSubjectName] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNeedsKey, setAiNeedsKey] = useState(false);
  const [resetKey, setResetKey] = useState<string | null>(null);

  const customSubjectMap = useMemo(() => {
    const map: Record<string, { name: string; shortName: string; code: string }> = {};
    for (const cs of data.customSubjects ?? []) {
      map[cs.id] = { name: cs.name, shortName: cs.shortName, code: cs.code };
    }
    return map;
  }, [data.customSubjects]);

  const subjectKeys = useMemo(() => {
    const defaults = Object.keys(SUBJECTS);
    const fromMySubjects = (data.customSubjects ?? []).map((s) => s.id);
    const fromTotals = Object.keys(totals).filter(
      (k) => !defaults.includes(k) && !fromMySubjects.includes(k)
    );
    return [...defaults, ...fromMySubjects, ...fromTotals];
  }, [totals, data.customSubjects]);

  const summary = useMemo(() => {
    const rows = Object.values(totals);
    const present = rows.reduce((s, r) => s + r.present, 0);
    const total = rows.reduce((s, r) => s + r.total, 0);
    return {
      present,
      total,
      pct: total > 0 ? Math.round((present / total) * 1000) / 10 : null,
    };
  }, [totals]);

  const bump = (key: string, attended: boolean) => {
    const cur = totals[key] || { present: 0, total: 0 };
    setSubjectAttendanceTotal(key, {
      present: cur.present + (attended ? 1 : 0),
      total: cur.total + 1,
    });
  };

  const updateManual = (key: string, present: number, total: number) => {
    const safeTotal = Math.max(0, Math.floor(total));
    const safePresent = Math.max(0, Math.min(safeTotal, Math.floor(present)));
    setSubjectAttendanceTotal(key, { present: safePresent, total: safeTotal });
  };

  const handleAddCustom = () => {
    const label = newSubjectName.trim();
    if (!label) return;
    setSubjectAttendanceTotal(label, { present: 0, total: 0 });
    setNewSubjectName('');
  };

  const askAIAdvisor = async () => {
    setAiOpen(true);
    setAiLoading(true);
    setAiText('');
    setAiNeedsKey(false);
    const breakdown = subjectKeys
      .map((k) => {
        const cur = totals[k] || { present: 0, total: 0 };
        const builtIn = SUBJECTS[k as keyof typeof SUBJECTS];
        const ov = data.settings.subjectOverrides?.[k];
        const name = ov?.shortName || builtIn?.shortName || customSubjectMap[k]?.shortName || k;
        const pct = cur.total > 0 ? ((cur.present / cur.total) * 100).toFixed(1) : '0.0';
        return `- ${name}: ${cur.present}/${cur.total} (${pct}%)`;
      })
      .join('\n');

    const res = await sendAIMessage(
      data.settings.aiApiKey || '',
      data.settings.aiModel,
      [
        {
          role: 'user',
          content: `Target attendance: ${targetPct}%.\nCurrent subject totals:\n${breakdown}\n\nGive a crisp 3–5 bullet recovery and skip-budget plan.`,
        },
      ],
      'You are an academic attendance advisor. Be concise, accurate, and actionable.'
    );
    if (res.error) {
      setAiText(res.error);
      setAiNeedsKey(Boolean(res.needsKey));
    } else {
      setAiText(res.content || 'No advice returned.');
    }
    setAiLoading(false);
  };

  if (!isLoaded) {
    return (
      <div className="screen">
        <div className="skeleton" style={{ height: 100, borderRadius: 20, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 120, borderRadius: 16 }} />
      </div>
    );
  }

  return (
    <div className="screen screen-narrow" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CompactHeader
        eyebrow="Smart Calculator"
        title="Attendance"
        subtitle={
          summary.pct === null
            ? `Target ${targetPct}% · Log your counts below`
            : `${summary.present}/${summary.total} classes · ${summary.pct}% overall`
        }
        mascotSrc="/characters/focus.webp"
        action={
          <button
            type="button"
            onClick={askAIAdvisor}
            style={{
              minHeight: 40,
              padding: '0 11px',
              borderRadius: 12,
              background: '#FACC15',
              color: '#1E293B',
              border: 'none',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
            }}
          >
            <Sparkles size={14} /> Advisor
          </button>
        }
      />

      {/* Overall Summary & Target Slider */}
      <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
              Overall Attendance
            </div>
            <div
              className="font-display tabular-nums"
              style={{
                fontSize: 28,
                fontWeight: 700,
                color:
                  summary.pct === null
                    ? 'var(--text-primary)'
                    : summary.pct >= targetPct
                    ? '#10B981'
                    : '#EF4444',
                lineHeight: 1.15,
              }}
            >
              {summary.pct === null ? '—' : `${summary.pct}%`}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>Goal</div>
            <div className="font-display tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent)' }}>
              {targetPct}%
            </div>
          </div>
        </div>
        <input
          type="range"
          min={50}
          max={95}
          value={targetPct}
          onChange={(e) => updateSettings({ targetAttendance: Number(e.target.value) })}
          aria-label="Target attendance percentage"
          style={{ width: '100%', accentColor: 'var(--accent)' }}
        />
      </div>

      {/* Add Custom Subject */}
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="input"
          value={newSubjectName}
          onChange={(e) => setNewSubjectName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddCustom()}
          placeholder="Add custom subject (e.g., Elective)"
          style={{ flex: 1 }}
        />
        <button
          type="button"
          onClick={handleAddCustom}
          disabled={!newSubjectName.trim()}
          style={{
            minHeight: 44,
            padding: '0 14px',
            borderRadius: 12,
            border: 'none',
            background: !newSubjectName.trim() ? 'var(--bg-elevated)' : 'var(--accent)',
            color: !newSubjectName.trim() ? 'var(--text-tertiary)' : '#FFFFFF',
            fontWeight: 700,
            fontSize: 13,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            cursor: !newSubjectName.trim() ? 'not-allowed' : 'pointer',
          }}
        >
          <Plus size={15} /> Add
        </button>
      </div>

      {/* Subject Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {subjectKeys.map((key) => {
          const subject = SUBJECTS[key as keyof typeof SUBJECTS];
          const customSub = customSubjectMap[key];
          const ov = data.settings.subjectOverrides?.[key];
          const label = ov?.shortName || subject?.name || customSub?.name || key;
          const code = subject?.code || customSub?.code;
          const cur = totals[key] || { present: 0, total: 0 };
          const advice = calcAttendanceAdvice(cur.present, cur.total, targetPct);
          const isCustom = !subject;

          return (
            <div
              key={key}
              className="card"
              style={{
                padding: 13,
                borderRadius: 16,
                borderColor:
                  advice.status === 'low'
                    ? 'rgba(239,68,68,0.38)'
                    : advice.status === 'safe'
                    ? 'rgba(16,185,129,0.28)'
                    : 'var(--border)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{label}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 1 }}>
                    {[code, `${cur.present} / ${cur.total} classes`].filter(Boolean).join(' · ')}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <span
                    className="font-display tabular-nums"
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color:
                        advice.status === 'low'
                          ? '#EF4444'
                          : advice.status === 'safe'
                          ? '#10B981'
                          : 'var(--text-tertiary)',
                    }}
                  >
                    {cur.total > 0 ? `${advice.pct.toFixed(1)}%` : '—'}
                  </span>
                  {(cur.total > 0 || isCustom) && (
                    <button
                      type="button"
                      onClick={() => setResetKey(key)}
                      aria-label={`Reset or remove ${label}`}
                      style={{
                        width: 34,
                        height: 34,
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
                      {isCustom ? <Trash2 size={14} color="#EF4444" /> : <RotateCcw size={14} />}
                    </button>
                  )}
                </div>
              </div>

              {/* Progress bar */}
              <div style={{ height: 5, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden', margin: '8px 0 6px' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, advice.pct)}%`,
                    background:
                      advice.status === 'low' ? '#EF4444' : advice.status === 'safe' ? '#10B981' : 'var(--accent)',
                    borderRadius: 999,
                  }}
                />
              </div>

              <div
                style={{
                  fontSize: 12,
                  color:
                    advice.status === 'low' ? '#EF4444' : advice.status === 'safe' ? '#10B981' : 'var(--text-tertiary)',
                  fontWeight: 600,
                  marginBottom: 8,
                }}
              >
                {advice.message}
              </div>

              {/* Quick + Present / + Absent & direct inputs */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => bump(key, true)}
                  style={{
                    flex: '1 1 110px',
                    minHeight: 40,
                    borderRadius: 10,
                    border: 'none',
                    background: 'rgba(16,185,129,0.14)',
                    color: '#059669',
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={14} /> Present
                </button>
                <button
                  type="button"
                  onClick={() => bump(key, false)}
                  style={{
                    flex: '1 1 110px',
                    minHeight: 40,
                    borderRadius: 10,
                    border: 'none',
                    background: 'rgba(239,68,68,0.12)',
                    color: '#DC2626',
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    cursor: 'pointer',
                  }}
                >
                  <Minus size={14} /> Absent
                </button>
                <input
                  type="number"
                  min={0}
                  value={cur.present}
                  onChange={(e) => updateManual(key, Number(e.target.value), cur.total)}
                  aria-label={`${label} present count`}
                  className="tabular-nums"
                  style={{
                    width: 58,
                    minHeight: 40,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-base)',
                    color: 'var(--text-primary)',
                    textAlign: 'center',
                    fontSize: 12.5,
                  }}
                />
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>/</span>
                <input
                  type="number"
                  min={0}
                  value={cur.total}
                  onChange={(e) => updateManual(key, cur.present, Number(e.target.value))}
                  aria-label={`${label} total count`}
                  className="tabular-nums"
                  style={{
                    width: 58,
                    minHeight: 40,
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-base)',
                    color: 'var(--text-primary)',
                    textAlign: 'center',
                    fontSize: 12.5,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* AI Advisor Modal */}
      {aiOpen && (
        <div className="modal-overlay" onClick={() => setAiOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 className="font-display" style={{ fontSize: 16.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={16} color="var(--accent)" /> Attendance Recovery Plan
              </h2>
              <button type="button" onClick={() => setAiOpen(false)} aria-label="Close advisor" style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 6 }}>
                <X size={18} />
              </button>
            </div>
            {aiLoading ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 0', color: 'var(--text-secondary)', fontSize: 13 }}>
                <Loader2 size={16} className="animate-spin" /> Calculating advice…
              </div>
            ) : (
              <div style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                {aiText}
              </div>
            )}
            {aiNeedsKey && (
              <Link href="/profile/ai" style={{ display: 'inline-block', marginTop: 10, fontSize: 12.5, fontWeight: 700, color: 'var(--accent)' }}>
                Configure AI Key in Profile →
              </Link>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(resetKey)}
        title={resetKey && SUBJECTS[resetKey as keyof typeof SUBJECTS] ? 'Reset attendance count?' : 'Remove custom subject?'}
        description={
          resetKey && SUBJECTS[resetKey as keyof typeof SUBJECTS]
            ? `This resets the logged totals for ${SUBJECTS[resetKey as keyof typeof SUBJECTS].name} back to 0 / 0.`
            : `Remove "${resetKey}" from your attendance tracker?`
        }
        confirmLabel={resetKey && SUBJECTS[resetKey as keyof typeof SUBJECTS] ? 'Reset' : 'Remove'}
        danger
        onCancel={() => setResetKey(null)}
        onConfirm={() => {
          if (resetKey) {
            if (SUBJECTS[resetKey as keyof typeof SUBJECTS]) {
              setSubjectAttendanceTotal(resetKey, { present: 0, total: 0 });
            } else {
              removeSubjectAttendanceTotal(resetKey);
            }
          }
          setResetKey(null);
        }}
      />
    </div>
  );
}
