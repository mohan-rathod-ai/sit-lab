'use client';

import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  XCircle,
  Undo2,
  AlertTriangle,
  ExternalLink,
  Calendar,
  BookOpen,
  FileText,
  Calculator,
  Clock,
  ArrowRight,
  ListChecks,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import type { BuddyProposedAction, BuddyStructuredCard } from '@/lib/buddy-agent-registry';
import type { ClientActionResult } from '@/lib/buddy-client-actions';

export type BuddyActionUiState = {
  action: BuddyProposedAction;
  result?: ClientActionResult;
  undone?: boolean;
};

interface BuddyRichCardsProps {
  cards?: BuddyStructuredCard[];
  onCompleteTask?: (taskId: string, title: string) => void;
  onDisambiguate?: (
    actionKind: 'complete_task' | 'reopen_task' | 'update_task' | 'delete_task',
    taskId: string,
    label: string
  ) => void;
}

export function BuddyRichCards({ cards, onCompleteTask, onDisambiguate }: BuddyRichCardsProps) {
  if (!cards || cards.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
      {cards.map((card, idx) => {
        switch (card.type) {
          case 'task_list':
            return (
              <div key={`card_${idx}`} style={cardBoxStyle}>
                <div style={cardHeaderStyle}>
                  <span style={cardTitleStyle}>
                    <ListChecks size={14} color="var(--accent)" />
                    {card.title}
                  </span>
                  <Link href="/tasks" style={cardLinkStyle}>
                    Open Tasks <ArrowRight size={11} />
                  </Link>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {card.items.slice(0, 6).map((t) => (
                    <div
                      key={t.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '7px 9px',
                        borderRadius: 10,
                        background: 'var(--bg-base)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            textDecoration: t.status === 'completed' ? 'line-through' : 'none',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {t.title}
                        </div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {t.subjectId && <span>{t.subjectId}</span>}
                          {t.dueDate && <span>Due {t.dueDate}</span>}
                          {t.dueTime && <span>{t.dueTime}</span>}
                          <span style={{ color: priorityColor(t.priority), fontWeight: 600 }}>
                            {t.priority}
                          </span>
                        </div>
                      </div>
                      {t.status === 'pending' && onCompleteTask && (
                        <button
                          type="button"
                          onClick={() => onCompleteTask(t.id, t.title)}
                          style={{
                            padding: '4px 8px',
                            borderRadius: 7,
                            border: '1px solid rgba(13,163,82,0.35)',
                            background: 'rgba(13,163,82,0.1)',
                            color: '#0DA352',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          Done
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );

          case 'attendance_summary':
            return (
              <div key={`card_${idx}`} style={cardBoxStyle}>
                <div style={cardHeaderStyle}>
                  <span style={cardTitleStyle}>
                    <Calendar size={14} color="var(--accent)" />
                    {card.title}
                  </span>
                  <Link href="/attendance" style={cardLinkStyle}>
                    Tracker <ArrowRight size={11} />
                  </Link>
                </div>
                <div
                  style={{
                    fontSize: 10.5,
                    color: '#B45309',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    borderRadius: 8,
                    padding: '5px 8px',
                    marginBottom: 8,
                    lineHeight: 1.35,
                  }}
                >
                  {card.disclaimer}
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                  <span className="font-mono-num" style={{ fontSize: 18, fontWeight: 700, color: card.overallPercent >= card.officialMinimum ? '#0DA352' : '#DC2626' }}>
                    {card.overallPercent.toFixed(1)}%
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                    Goal {card.personalTarget}% · Official SIT min {card.officialMinimum}%
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {card.subjects.slice(0, 8).map((s) => {
                    const color = s.percent >= card.officialMinimum ? '#0DA352' : s.percent >= 75 ? '#D97706' : '#DC2626';
                    return (
                      <div key={s.subjectId} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, gap: 6 }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {s.name} ({s.attended}/{s.total})
                          </span>
                          <span className="font-mono-num" style={{ fontWeight: 700, color, flexShrink: 0 }}>
                            {s.percent.toFixed(1)}%{' '}
                            <span style={{ fontWeight: 500, color: 'var(--text-tertiary)', fontSize: 10 }}>
                              {s.classesNeeded > 0 ? `+${s.classesNeeded} req` : `${s.safeSkips} skip`}
                            </span>
                          </span>
                        </div>
                        <div style={{ height: 4, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${Math.min(100, s.percent)}%`, background: color, borderRadius: 99 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );

          case 'cgpa_card':
            return (
              <div key={`card_${idx}`} style={cardBoxStyle}>
                <div style={cardHeaderStyle}>
                  <span style={cardTitleStyle}>
                    <Calculator size={14} color="var(--accent)" />
                    {card.title}
                  </span>
                  <Link href="/cgpa" style={cardLinkStyle}>
                    Open CGPA <ArrowRight size={11} />
                  </Link>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, marginBottom: 8 }}>
                  <div style={metricBoxStyle}>
                    <div style={metricLabelStyle}>CGPA</div>
                    <div className="font-mono-num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>
                      {card.cgpa.toFixed(2)}
                    </div>
                  </div>
                  <div style={metricBoxStyle}>
                    <div style={metricLabelStyle}>SIT % (×10)</div>
                    <div className="font-mono-num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {card.percentage.toFixed(1)}%
                    </div>
                  </div>
                  <div style={metricBoxStyle}>
                    <div style={metricLabelStyle}>Credits</div>
                    <div className="font-mono-num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {card.totalCredits}
                    </div>
                  </div>
                </div>
                {card.requiredSgpa && (
                  <div
                    style={{
                      fontSize: 11.5,
                      padding: '7px 9px',
                      borderRadius: 9,
                      background: card.requiredSgpa.achievable ? 'rgba(13,163,82,0.09)' : 'rgba(239,68,68,0.09)',
                      border: `1px solid ${card.requiredSgpa.achievable ? 'rgba(13,163,82,0.28)' : 'rgba(239,68,68,0.28)'}`,
                      color: 'var(--text-primary)',
                      marginBottom: 6,
                    }}
                  >
                    <strong>Target {card.requiredSgpa.targetCgpa.toFixed(2)}:</strong> {card.requiredSgpa.explanation}
                  </div>
                )}
                {card.simulation && (
                  <div
                    style={{
                      fontSize: 11.5,
                      padding: '7px 9px',
                      borderRadius: 9,
                      background: 'rgba(29,92,229,0.08)',
                      border: '1px solid rgba(29,92,229,0.22)',
                      color: 'var(--text-primary)',
                      marginBottom: 6,
                    }}
                  >
                    <strong>What-if ({card.simulation.matchedCourse}):</strong>{' '}
                    <span className="font-mono-num">
                      {card.simulation.beforeCgpa.toFixed(2)} → {card.simulation.afterCgpa.toFixed(2)} (
                      {card.simulation.delta >= 0 ? '+' : ''}
                      {card.simulation.delta.toFixed(2)})
                    </span>
                  </div>
                )}
                {card.semesters.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {card.semesters.map((sem) => (
                      <div
                        key={sem.label}
                        style={{
                          fontSize: 10.5,
                          padding: '3px 7px',
                          borderRadius: 7,
                          background: 'var(--bg-base)',
                          border: '1px solid var(--border)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {sem.label}: <strong className="font-mono-num">{sem.sgpa.toFixed(2)}</strong> ({sem.credits} cr)
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );

          case 'timetable_card':
            return (
              <div key={`card_${idx}`} style={cardBoxStyle}>
                <div style={cardHeaderStyle}>
                  <span style={cardTitleStyle}>
                    <Clock size={14} color="var(--accent)" />
                    {card.title}
                  </span>
                  <Link href="/schedule" style={cardLinkStyle}>
                    Timetable <ArrowRight size={11} />
                  </Link>
                </div>
                {card.classes.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>No classes scheduled.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {card.classes.map((c, i) => (
                      <div
                        key={`${c.subjectId}_${c.startTime}_${i}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '6px 9px',
                          borderRadius: 9,
                          background: 'var(--bg-base)',
                          border: '1px solid var(--border)',
                          fontSize: 12,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.name}</div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)' }}>
                            {c.type}{c.room ? ` · ${c.room}` : ''}
                          </div>
                        </div>
                        <span className="font-mono-num" style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', flexShrink: 0 }}>
                          {c.startTime}–{c.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {card.freeSlots && card.freeSlots.length > 0 && (
                  <div style={{ marginTop: 7, fontSize: 11, color: '#0DA352', fontWeight: 600 }}>
                    Free windows:{' '}
                    {card.freeSlots
                      .slice(0, 4)
                      .map((f) => `${f.startTime}–${f.endTime} (${f.durationMinutes}m)`)
                      .join(' · ')}
                  </div>
                )}
              </div>
            );

          case 'question_papers':
            return (
              <div key={`card_${idx}`} style={cardBoxStyle}>
                <div style={cardHeaderStyle}>
                  <span style={cardTitleStyle}>
                    <FileText size={14} color="var(--accent)" />
                    {card.title}
                  </span>
                  <Link href="/question-papers" style={cardLinkStyle}>
                    All Papers <ArrowRight size={11} />
                  </Link>
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', marginBottom: 6 }}>
                  {card.note}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {card.items.slice(0, 6).map((item) => {
                    const isExternal = Boolean(item.url && /^https?:\/\//i.test(item.url));
                    const href = item.url || `/question-papers?paper=${encodeURIComponent(item.id)}`;
                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '7px 9px',
                          borderRadius: 9,
                          background: 'var(--bg-base)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.title}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)' }}>
                            {[item.subject, item.examMonth, item.examYear, item.semester ? `Sem ${item.semester}` : null]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>
                        {isExternal ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" style={cardBtnStyle}>
                            Open <ExternalLink size={11} />
                          </a>
                        ) : (
                          <Link href={href} style={cardBtnStyle}>
                            Open <ArrowRight size={11} />
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );

          case 'documents':
            return (
              <div key={`card_${idx}`} style={cardBoxStyle}>
                <div style={cardHeaderStyle}>
                  <span style={cardTitleStyle}>
                    <BookOpen size={14} color="var(--accent)" />
                    {card.title}
                  </span>
                  <Link href="/library" style={cardLinkStyle}>
                    Library <ArrowRight size={11} />
                  </Link>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {card.items.slice(0, 6).map((doc) => (
                    <div
                      key={doc.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '7px 9px',
                        borderRadius: 9,
                        background: 'var(--bg-base)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {doc.title}
                        </div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)' }}>
                          {[doc.category, doc.subject, doc.module, doc.semester ? `Sem ${doc.semester}` : null]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                        <Link href={`/library/resource/${encodeURIComponent(doc.id)}`} style={cardBtnSecondaryStyle}>
                          Details
                        </Link>
                        {doc.url && /^https?:\/\//i.test(doc.url) && (
                          <a href={doc.url} target="_blank" rel="noopener noreferrer" style={cardBtnStyle}>
                            Drive <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );

          case 'study_plan':
            return (
              <div key={`card_${idx}`} style={cardBoxStyle}>
                <div style={cardHeaderStyle}>
                  <span style={cardTitleStyle}>
                    <GraduationCap size={14} color="var(--accent)" />
                    {card.title}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: card.blocks.length ? 8 : 0 }}>
                  {card.steps.map((st, i) => (
                    <div key={`${st.label}_${i}`} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5 }}>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          flexShrink: 0,
                          background: st.status === 'done' ? '#0DA352' : st.status === 'partial' ? '#D97706' : '#94A3B8',
                        }}
                      />
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{st.label}</span>
                      {st.detail && <span style={{ color: 'var(--text-tertiary)', fontSize: 10.5 }}>— {st.detail}</span>}
                    </div>
                  ))}
                </div>
                {card.blocks.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {card.blocks.map((b, i) => (
                      <div
                        key={`${b.time}_${i}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 11.5,
                          padding: '5px 8px',
                          borderRadius: 8,
                          background: 'var(--bg-base)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{b.focus}</span>
                        <span className="font-mono-num" style={{ color: 'var(--accent)', fontWeight: 600, flexShrink: 0 }}>
                          {b.time} ({b.durationMinutes}m)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );

          case 'navigation_links':
            return (
              <div key={`card_${idx}`} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {card.links.map((lnk) => (
                  <Link
                    key={`${lnk.toolName}_${lnk.href}`}
                    href={lnk.href}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 11px',
                      borderRadius: 9,
                      border: '1px solid var(--border)',
                      background: 'var(--bg-elevated)',
                      color: 'var(--accent)',
                      fontSize: 11.5,
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <Sparkles size={11} />
                    {lnk.label}
                    <ArrowRight size={11} />
                  </Link>
                ))}
              </div>
            );

          case 'disambiguation':
            return (
              <div
                key={`card_${idx}`}
                style={{
                  ...cardBoxStyle,
                  borderColor: 'rgba(245,158,11,0.35)',
                  background: 'rgba(245,158,11,0.06)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 7 }}>
                  {card.prompt}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {card.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onDisambiguate?.(card.actionKind, opt.id, opt.label)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: 9,
                        border: '1px solid var(--border)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        fontSize: 12,
                        fontWeight: 600,
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {opt.label}
                      </span>
                      {opt.meta && (
                        <span style={{ fontSize: 10.5, color: 'var(--text-tertiary)', flexShrink: 0 }}>
                          {opt.meta}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            );

          default:
            return null;
        }
      })}
    </div>
  );
}

interface BuddyProposedActionCardProps {
  state: BuddyActionUiState;
  onConfirm: () => void;
  onCancel: () => void;
  onUndo?: () => void;
}

export function BuddyProposedActionCard({
  state,
  onConfirm,
  onCancel,
  onUndo,
}: BuddyProposedActionCardProps) {
  const { action, result, undone } = state;
  const isPending = action.status === 'pending' && !result;
  const isSuccess = Boolean(result?.ok && !undone);
  const isFailed = Boolean(result && !result.ok);

  return (
    <div
      style={{
        marginTop: 8,
        padding: '10px 12px',
        borderRadius: 12,
        background: undone
          ? 'var(--bg-elevated)'
          : isSuccess
            ? 'rgba(13,163,82,0.08)'
            : isFailed
              ? 'rgba(239,68,68,0.08)'
              : 'rgba(var(--accent-rgb), 0.08)',
        border: `1px solid ${
          undone
            ? 'var(--border)'
            : isSuccess
              ? 'rgba(13,163,82,0.3)'
              : isFailed
                ? 'rgba(239,68,68,0.3)'
                : 'rgba(var(--accent-rgb), 0.28)'
        }`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.35 }}>
          {action.confirmationRequired && isPending ? 'Confirm Action: ' : ''}
          {action.summary}
        </div>
        <span
          style={{
            fontSize: 10,
            fontWeight: 600,
            color: 'var(--text-tertiary)',
            textTransform: 'capitalize',
            flexShrink: 0,
          }}
        >
          {action.domain}
        </span>
      </div>

      {isPending && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button type="button" onClick={onConfirm} style={confirmBtnStyle}>
            <CheckCircle2 size={13} /> Confirm
          </button>
          <button type="button" onClick={onCancel} style={cancelBtnStyle}>
            <XCircle size={13} /> Cancel
          </button>
        </div>
      )}

      {action.status === 'cancelled' && !result && (
        <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 5, fontWeight: 600 }}>
          Cancelled — no changes made.
        </div>
      )}

      {result && (
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: undone ? 'var(--text-tertiary)' : result.ok ? '#0DA352' : '#DC2626',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {undone ? (
              <>
                <Undo2 size={12} /> Undone — previous value restored.
              </>
            ) : result.ok ? (
              <>
                <CheckCircle2 size={12} /> {result.message}
              </>
            ) : (
              <>
                <AlertTriangle size={12} /> {result.message}
              </>
            )}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {result.ok && result.undoAvailable && !undone && onUndo && (
              <button type="button" onClick={onUndo} style={undoBtnStyle}>
                <Undo2 size={11} /> Undo
              </button>
            )}
            {result.ok && result.navigateTo && !undone && (
              <Link href={result.navigateTo} style={cardLinkStyle}>
                Open <ArrowRight size={11} />
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function priorityColor(priority: 'high' | 'medium' | 'low'): string {
  if (priority === 'high') return '#DC2626';
  if (priority === 'low') return '#0DA352';
  return '#D97706';
}

const cardBoxStyle: React.CSSProperties = {
  padding: '10px 11px',
  borderRadius: 12,
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border)',
};

const cardHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  marginBottom: 7,
};

const cardTitleStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 12,
  fontWeight: 700,
  color: 'var(--text-primary)',
};

const cardLinkStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 3,
  fontSize: 11,
  fontWeight: 700,
  color: 'var(--accent)',
  textDecoration: 'none',
  flexShrink: 0,
};

const cardBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 3,
  padding: '4px 8px',
  borderRadius: 7,
  background: 'var(--accent)',
  color: '#FFFFFF',
  fontSize: 11,
  fontWeight: 700,
  textDecoration: 'none',
  flexShrink: 0,
};

const cardBtnSecondaryStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '4px 8px',
  borderRadius: 7,
  border: '1px solid var(--border)',
  background: 'var(--bg-surface)',
  color: 'var(--text-secondary)',
  fontSize: 11,
  fontWeight: 600,
  textDecoration: 'none',
  flexShrink: 0,
};

const metricBoxStyle: React.CSSProperties = {
  padding: '7px 8px',
  borderRadius: 9,
  background: 'var(--bg-base)',
  border: '1px solid var(--border)',
  textAlign: 'center',
};

const metricLabelStyle: React.CSSProperties = {
  fontSize: 10,
  color: 'var(--text-tertiary)',
  fontWeight: 600,
};

const confirmBtnStyle: React.CSSProperties = {
  padding: '6px 12px',
  borderRadius: 8,
  border: 'none',
  background: 'var(--accent)',
  color: '#FFFFFF',
  fontSize: 12,
  fontWeight: 700,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '6px 12px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--bg-surface)',
  color: 'var(--text-secondary)',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
};

const undoBtnStyle: React.CSSProperties = {
  padding: '3px 8px',
  borderRadius: 6,
  border: '1px solid var(--border)',
  background: 'var(--bg-surface)',
  color: 'var(--text-primary)',
  fontSize: 11,
  fontWeight: 700,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 3,
};
