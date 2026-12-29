'use client';

import { ChevronRight, Circle } from 'lucide-react';
import Link from 'next/link';
import { Task } from '@/lib/store';
import { SUBJECTS, SubjectCode } from '@/lib/timetable-data';
import { useApp } from '@/lib/app-context';
import { getDaysUntil, isToday, isTomorrow } from '@/lib/time-utils';

interface TasksWidgetProps {
  tasks: Task[];
  onComplete: (id: string) => void;
}

const PRIORITY_COLOR = {
  high: '#EF4444',
  medium: '#F59E0B',
  low: '#10B981',
};

function formatDue(task: Task): string {
  if (!task.dueDate) return '';
  const d = new Date(task.dueDate + 'T00:00:00');
  if (isToday(d)) return task.dueTime ? `Today ${task.dueTime}` : 'Today';
  if (isTomorrow(d)) return 'Tomorrow';
  const days = getDaysUntil(d);
  if (days < 0) return `${Math.abs(days)}d overdue`;
  return `In ${days}d`;
}

export function TasksWidget({ tasks, onComplete }: TasksWidgetProps) {
  const { data } = useApp();
  const pending = tasks
    .filter((t) => t.status === 'pending')
    .sort((a, b) => {
      const pOrder = { high: 0, medium: 1, low: 2 };
      return pOrder[a.priority] - pOrder[b.priority];
    })
    .slice(0, 4);

  return (
    <section>
      <div className="section-header" style={{ marginBottom: 8 }}>
        <span
          className="font-display"
          style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}
        >
          Pending Assignments &amp; Tasks
        </span>
        <Link
          href="/tasks"
          prefetch={false}
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: 'var(--accent)',
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
          }}
        >
          View all <ChevronRight size={14} />
        </Link>
      </div>

      {pending.length === 0 ? (
        <div
          style={{
            padding: '16px',
            textAlign: 'center',
            background: 'var(--bg-surface)',
            borderRadius: 16,
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
            All caught up
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2 }}>
            No pending assignments right now
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {pending.map((task) => {
            const builtInSubject =
              task.subjectId && task.subjectId in SUBJECTS
                ? SUBJECTS[task.subjectId as SubjectCode]
                : null;
            const customSubject = task.subjectId
              ? data.customSubjects?.find((s) => s.id === task.subjectId || s.code === task.subjectId)
              : null;
            const subjectLabel = builtInSubject?.shortName ?? customSubject?.shortName ?? null;
            const dueText = formatDue(task);
            const isOverdue =
              Boolean(task.dueDate) && getDaysUntil(new Date(task.dueDate + 'T00:00:00')) < 0;

            return (
              <div
                key={task.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 12px 6px 4px',
                  minHeight: 48,
                  background: 'var(--bg-surface)',
                  borderRadius: 14,
                  border: '1px solid var(--border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onComplete(task.id)}
                  aria-label={`Complete task: ${task.title}`}
                  style={{
                    width: 40,
                    height: 40,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-tertiary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Circle size={19} />
                </button>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {task.title}
                  </div>
                  {(subjectLabel || dueText) && (
                    <div
                      style={{
                        fontSize: 11,
                        color: isOverdue ? '#EF4444' : 'var(--text-tertiary)',
                        marginTop: 1,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {[subjectLabel, dueText].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>

                <span
                  aria-label={`${task.priority} priority`}
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: PRIORITY_COLOR[task.priority],
                    flexShrink: 0,
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
