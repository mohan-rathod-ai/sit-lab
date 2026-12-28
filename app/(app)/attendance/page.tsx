'use client';
import { useState, useMemo } from 'react';
import { TrendingUp, AlertTriangle, CheckCircle, Calendar, Bot, Calculator, ChevronRight, Info } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { ACADEMIC_CALENDAR_2026_27, daysUntil } from '@/lib/academic-calendar';

interface SubjectAttendance {
  subjectId: string;
  subjectName: string;
  total: number;
  present: number;
  percentage: number;
  color: string;
}

interface LeaveRecommendation {
  date: string;
  reason: string;
  impact: 'low' | 'medium' | 'high';
  subjectsAffected: number;
}

// Best leave dates = days with fewer classes or near holidays
const BEST_LEAVE_DATES: LeaveRecommendation[] = [
  { date: '2026-11-13', reason: 'SPANDANA cultural event — attendance may be relaxed', impact: 'low', subjectsAffected: 0 },
  { date: '2026-11-14', reason: 'SPANDANA Day 2 — cultural program day', impact: 'low', subjectsAffected: 1 },
  { date: '2026-11-21', reason: 'Parents Meeting day — light academic schedule', impact: 'low', subjectsAffected: 2 },
  { date: '2026-12-27', reason: 'Start of Preparation Holidays — no regular classes', impact: 'low', subjectsAffected: 0 },
  { date: '2026-10-24', reason: 'Saturday — minimal classes', impact: 'low', subjectsAffected: 1 },
  { date: '2026-11-28', reason: 'BoE Meeting day — some periods may be free', impact: 'medium', subjectsAffected: 2 },
];

const WORST_LEAVE_DATES: LeaveRecommendation[] = [
  { date: '2026-10-29', reason: '⚠️ I Test begins — CRITICAL! Do not skip', impact: 'high', subjectsAffected: 6 },
  { date: '2026-10-30', reason: '⚠️ I Test Day 2 — CRITICAL!', impact: 'high', subjectsAffected: 6 },
  { date: '2026-12-14', reason: '⚠️ II Test begins — CRITICAL!', impact: 'high', subjectsAffected: 6 },
  { date: '2026-12-26', reason: '⚠️ Last working day — final attendance freeze', impact: 'high', subjectsAffected: 6 },
  { date: '2026-11-16', reason: '⚠️ I Test evaluation deadline — important', impact: 'medium', subjectsAffected: 4 },
];

function calcAllowedLeaves(total: number, target: number): number {
  // To maintain `target`% attendance: present/total >= target/100
  // Can be absent for: total - ceil(total * target / 100) times
  const minPresent = Math.ceil(total * target / 100);
  return Math.max(0, total - minPresent);
}

export default function AttendancePage() {
  const { data } = useApp();
  const [manualData, setManualData] = useState<Record<string, { total: number; present: number }>>(
    {
      'COA': { total: 28, present: 24 },
      'OS':  { total: 26, present: 22 },
      'Java':{ total: 24, present: 20 },
      'DS':  { total: 22, present: 19 },
      'SP':  { total: 20, present: 17 },
    }
  );
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [showBest, setShowBest] = useState(true);
  const [editingSubject, setEditingSubject] = useState<string | null>(null);

  // ─── Circular Progress Ring ───────────────────────────────────────────────────
  function CircularRing({ percent, color, size = 72 }: { percent: number; color: string; size?: number }) {
    const r = (size - 8) / 2;
    const circ = 2 * Math.PI * r;
    const offset = circ - (percent / 100) * circ;
    return (
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--border)" strokeWidth="6" />
          <circle
            cx={size/2} cy={size/2} r={r} fill="none"
            stroke={color} strokeWidth="6"
            strokeDasharray={circ} strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.4,0,0.2,1)' }}
          />
        </svg>
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: size > 60 ? 14 : 11, fontWeight: 800, color, lineHeight: 1 }}>{percent}%</span>
        </div>
      </div>
    );
  }

  const target = data.settings.targetAttendance ?? 75;

  const subjectStats: SubjectAttendance[] = useMemo(() => {
    return Object.entries(manualData).map(([subjectId, d]) => ({
      subjectId,
      subjectName: subjectId,
      total: d.total,
      present: d.present,
      percentage: d.total > 0 ? Math.round((d.present / d.total) * 100) : 0,
      color: d.total > 0 && Math.round((d.present / d.total) * 100) >= target
        ? '#22C55E' : d.total > 0 && Math.round((d.present / d.total) * 100) >= target - 5
        ? '#F59E0B' : '#EF4444',
    }));
  }, [manualData, target]);

  const overallPercent = useMemo(() => {
    const totalClasses = Object.values(manualData).reduce((s, d) => s + d.total, 0);
    const totalPresent = Object.values(manualData).reduce((s, d) => s + d.present, 0);
    return totalClasses > 0 ? Math.round((totalPresent / totalClasses) * 100) : 0;
  }, [manualData]);

  const totalClasses = Object.values(manualData).reduce((s, d) => s + d.total, 0);
  const allowedLeaves = calcAllowedLeaves(totalClasses, target);
  const actualAbsent = totalClasses - Object.values(manualData).reduce((s, d) => s + d.present, 0);
  const remainingLeaves = Math.max(0, allowedLeaves - actualAbsent);

  const getAiInsight = async () => {
    if (!data.settings.aiApiKey) {
      setAiInsight('⚠️ Add your OpenRouter API key in Profile to get AI-powered attendance advice.');
      return;
    }
    setIsLoadingAI(true);
    try {
      const prompt = `You are an academic advisor for ${data.settings.name}, a ${data.settings.year} student at SIT Tumakuru.

Attendance data:
${subjectStats.map(s => `- ${s.subjectName}: ${s.present}/${s.total} classes = ${s.percentage}%`).join('\n')}

Overall: ${overallPercent}% (Target: ${target}%)
Remaining allowed leaves before dropping below target: ${remainingLeaves}

Academic Calendar upcoming:
- I Test: Oct 29-31 (${daysUntil('2026-10-29')} days away)
- II Test: Dec 14-16
- Sem End Exam: Jan 2-23, 2027

Give a BRIEF (4-5 bullet points) strategic attendance advice:
1. Which subject needs urgent attention?
2. How many more classes can be missed safely?
3. Best strategy for the upcoming weeks
4. Warning about upcoming critical dates
5. One motivational tip

Keep it concise, practical, and friendly.`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: data.settings.aiApiKey,
          model: data.settings.aiModel,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const d = await res.json();
      setAiInsight(d.content || 'Could not get AI advice.');
    } catch {
      setAiInsight('❌ Could not connect to AI. Check your internet and API key.');
    }
    setIsLoadingAI(false);
  };

  const urgentSubjects = subjectStats.filter(s => s.percentage < target);

  return (
    <div className="screen">
      {/* Header */}
      <div className="subpage-hero" style={{ background: 'radial-gradient(circle at 86% 35%, rgba(167, 243, 208, 0.42), transparent 46%), linear-gradient(142deg, #1FA3D4 0%, #1D5CE5 58%, #1648B8 100%)' }}>
        <div style={{ position: 'relative', zIndex: 2, flex: 1, minWidth: 0 }}>
          <h1 className="font-display" style={{ fontSize: 'clamp(1.5rem, 3.2vw, 2.1rem)', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.12 }}>
            Attendance Tracker
          </h1>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 4 }}>
            Smart leave advisor &amp; attendance predictor
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/characters/streak.webp" alt="" aria-hidden="true" className="subpage-hero-mascot" draggable={false} />
      </div>

      {/* Overall stats hero */}
      <div className="animate-fade-up" style={{
        background: `linear-gradient(135deg, ${overallPercent >= target ? '#059669' : overallPercent >= target - 5 ? '#D97706' : '#DC2626'} 0%, ${overallPercent >= target ? '#10B981' : overallPercent >= target - 5 ? '#F59E0B' : '#EF4444'} 100%)`,
        borderRadius: 'var(--radius-xl)',
        padding: '28px 24px',
        color: 'white',
        marginBottom: 24,
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', top: -30, right: -30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
        <div style={{ fontSize: 56, fontWeight: 900, lineHeight: 1, marginBottom: 8 }}>
          {overallPercent}%
        </div>
        <div style={{ fontSize: 16, opacity: 0.85, fontWeight: 600, marginBottom: 16 }}>
          Overall Attendance
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 32 }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{remainingLeaves}</div>
            <div style={{ fontSize: 11, opacity: 0.7 }}>Leaves left</div>
          </div>
          <div style={{ width: 1, background: 'rgba(255,255,255,0.2)' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{target}%</div>
            <div style={{ fontSize: 11, opacity: 0.7 }}>Target</div>
          </div>
          <div style={{ width: 1, background: 'rgba(255,255,255,0.2)' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{actualAbsent}</div>
            <div style={{ fontSize: 11, opacity: 0.7 }}>Absences</div>
          </div>
        </div>
      </div>

      {/* Urgent warnings */}
      {urgentSubjects.length > 0 && (
        <div className="animate-fade-up" style={{ marginBottom: 20 }}>
          {urgentSubjects.map(s => (
            <div key={s.subjectId} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
              background: '#FEF2F2', border: '1px solid #FCA5A5',
              borderRadius: 12, marginBottom: 8,
            }}>
              <AlertTriangle size={18} color="#EF4444" />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#DC2626' }}>
                  {s.subjectName} is at {s.percentage}%
                </div>
                <div style={{ fontSize: 11, color: '#B91C1C', marginTop: 2 }}>
                  Need to attend next {Math.ceil(((target / 100) * (s.total + 10) - s.present))} classes without absence to recover
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Subject breakdown — ring grid */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <div className="section-header" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 3, height: 16, borderRadius: 2, background: 'linear-gradient(180deg,var(--accent),#A855F7)' }} />
            <span className="section-title">Subject Breakdown</span>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>tap to edit</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {subjectStats.map(s => {
            const leaveLeft = Math.max(0, calcAllowedLeaves(s.total, target) - (s.total - s.present));
            const isEditing = editingSubject === s.subjectId;
            return (
              <div
                key={s.subjectId}
                className="press-scale"
                onClick={() => setEditingSubject(isEditing ? null : s.subjectId)}
                style={{
                  background: 'var(--bg-surface)',
                  border: `1px solid ${s.percentage < target ? '#EF444330' : 'var(--border)'}`,
                  borderRadius: 'var(--radius-md)',
                  padding: '16px 14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <CircularRing percent={s.percentage} color={s.color} size={64} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{s.subjectName}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 6 }}>{s.present}/{s.total} classes</div>
                    <span style={{
                      display: 'inline-block',
                      padding: '2px 8px', borderRadius: 12,
                      background: leaveLeft > 3 ? '#D1FAE520' : leaveLeft > 0 ? '#FEF3C720' : '#FEE2E220',
                      color: leaveLeft > 3 ? '#059669' : leaveLeft > 0 ? '#D97706' : '#EF4444',
                      fontSize: 10, fontWeight: 700,
                    }}>
                      {leaveLeft > 0 ? `${leaveLeft} leaves left` : '⚠️ No leaves!'}
                    </span>
                  </div>
                </div>
                {isEditing && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }} onClick={e => e.stopPropagation()}>
                    <input
                      type="number"
                      value={manualData[s.subjectId]?.present || 0}
                      onChange={e => setManualData(prev => ({ ...prev, [s.subjectId]: { ...prev[s.subjectId], present: parseInt(e.target.value) || 0 } }))}
                      style={{ flex: 1, padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-base)', color: 'var(--text-primary)', fontSize: 12, textAlign: 'center', outline: 'none' }}
                      min={0} max={manualData[s.subjectId]?.total || 100}
                      placeholder="Present"
                    />
                    <span style={{ display: 'flex', alignItems: 'center', color: 'var(--text-tertiary)', fontSize: 14, fontWeight: 700 }}>/</span>
                    <input
                      type="number"
                      value={manualData[s.subjectId]?.total || 0}
                      onChange={e => setManualData(prev => ({ ...prev, [s.subjectId]: { ...prev[s.subjectId], total: parseInt(e.target.value) || 0 } }))}
                      style={{ flex: 1, padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-base)', color: 'var(--text-primary)', fontSize: 12, textAlign: 'center', outline: 'none' }}
                      min={0} placeholder="Total"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Leave Advisor */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            onClick={() => setShowBest(true)}
            style={{
              flex: 1, padding: '10px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 700, cursor: 'pointer',
              border: `1.5px solid ${showBest ? '#22C55E' : 'var(--border)'}`,
              background: showBest ? '#22C55E15' : 'var(--bg-surface)',
              color: showBest ? '#22C55E' : 'var(--text-secondary)',
            }}
          >
            ✅ Best Leave Days
          </button>
          <button
            onClick={() => setShowBest(false)}
            style={{
              flex: 1, padding: '10px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 700, cursor: 'pointer',
              border: `1.5px solid ${!showBest ? '#EF4444' : 'var(--border)'}`,
              background: !showBest ? '#EF444415' : 'var(--bg-surface)',
              color: !showBest ? '#EF4444' : 'var(--text-secondary)',
            }}
          >
            🚫 Worst Leave Days
          </button>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 12 }}>
          {showBest ? '💡 AI recommends these dates for taking leave (least attendance impact):' : '⚠️ Never take leave on these dates:'}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {(showBest ? BEST_LEAVE_DATES : WORST_LEAVE_DATES).map(rec => {
            const days = daysUntil(rec.date);
            return (
              <div key={rec.date} style={{
                display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 16px',
                background: 'var(--bg-surface)',
                border: `1px solid ${showBest ? '#22C55E30' : '#EF444430'}`,
                borderLeft: `4px solid ${showBest ? '#22C55E' : '#EF4444'}`,
                borderRadius: '0 12px 12px 0',
              }}>
                <div style={{ textAlign: 'center', minWidth: 44, flexShrink: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: showBest ? '#22C55E' : '#EF4444' }}>
                    {new Date(rec.date + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>
                    {days >= 0 ? `${days}d` : 'Past'}
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                    {rec.reason}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <span style={{
                      padding: '2px 8px', borderRadius: 'var(--radius-pill)',
                      background: rec.impact === 'low' ? '#D1FAE5' : rec.impact === 'medium' ? '#FEF3C7' : '#FEE2E2',
                      color: rec.impact === 'low' ? '#065F46' : rec.impact === 'medium' ? '#92400E' : '#991B1B',
                      fontSize: 10, fontWeight: 700,
                    }}>
                      {rec.impact === 'low' ? '🟢 Low impact' : rec.impact === 'medium' ? '🟡 Medium risk' : '🔴 NEVER skip!'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI Advisor */}
      <div className="animate-fade-up" style={{ marginBottom: 32 }}>
        <button
          onClick={getAiInsight}
          disabled={isLoadingAI}
          className="btn-primary"
          style={{ width: '100%', justifyContent: 'center', padding: '16px', fontSize: 15, borderRadius: 'var(--radius-md)', marginBottom: 14 }}
          id="get-ai-advice-btn"
        >
          {isLoadingAI ? '⏳ Getting AI advice...' : '🤖 Get Personalized AI Advice'}
        </button>

        {aiInsight && (
          <div style={{
            padding: '18px',
            background: 'linear-gradient(135deg, var(--accent-light), #F5F3FF)',
            border: '1px solid var(--accent)30',
            borderRadius: 'var(--radius-lg)',
            fontSize: 13,
            color: 'var(--text-primary)',
            lineHeight: 1.7,
            whiteSpace: 'pre-wrap',
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 10, letterSpacing: '0.04em' }}>
              🤖 AI ATTENDANCE ADVISOR
            </div>
            {aiInsight}
          </div>
        )}
      </div>
    </div>
  );
}
