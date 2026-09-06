'use client';
import { ChevronRight, CheckCircle2, Circle, Flag } from 'lucide-react';
import Link from 'next/link';
import { Task } from '@/lib/store';
import { SUBJECTS } from '@/lib/timetable-data';
import { getDaysUntil, isToday, isTomorrow } from '@/lib/time-utils';

interface TasksWidgetProps {
  tasks: Task[];
  onComplete: (id: string) => void;
}

const PRIORITY_COLOR = {
  high: '#EF4444',
  medium: '#F59E0B',
  low: '#22C55E',
};

const PRIORITY_LABEL = {
  high: 'High',
  medium: 'Med',
  low: 'Low',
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
  const pending = tasks
    .filter((t) => t.status === 'pending')
    .sort((a, b) => {
      const pOrder = { high: 0, medium: 1, low: 2 };
      return pOrder[a.priority] - pOrder[b.priority];
    })
    .slice(0, 4);

  return (
    <div>
      <div className="section-header">
        <span className="section-title">Tasks</span>
        <Link href="/tasks" style={{
          fontSize: 12,
          fontWeight: 600,
          color: 'var(--accent)',
          textDecoration: 'none',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}>
          View all <ChevronRight size={14} />
        </Link>
      </div>

      {pending.length === 0 ? (
        <div style={{
          padding: '24px',
          textAlign: 'center',
          background: 'var(--bg-surface)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border)',
        }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>✨</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>All caught up!</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>Enjoy your free time</div>
        </div>
      ) : (
        <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {pending.map((task) => {
            const subject = task.subjectId ? SUBJECTS[task.subjectId] : null;
            const dueText = formatDue(task);
            const isOverdue = task.dueDate && getDaysUntil(new Date(task.dueDate + 'T00:00:00')) < 0;

            return (
              <div
                key={task.id}
                className="animate-fade-up"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 14px',
                  background: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)',
                }}
              >
                {/* Complete button */}
                <button
                  onClick={() => onComplete(task.id)}
                  aria-label={`Complete task: ${task.title}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-tertiary)',
                    padding: 2,
                    flexShrink: 0,
                    transition: 'color 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = '#22C55E')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-tertiary)')}
                >
                  <Circle size={20} />
                </button>

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}>
                    {task.title}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 3 }}>
                    {subject && (
                      <span style={{
                        fontSize: 10,
                        fontWeight: 600,
                        padding: '1px 7px',
                        borderRadius: 'var(--radius-pill)',
                        background: subject.colorHex + '20',
                        color: subject.colorHex,
                      }}>
                        {subject.shortName}
                      </span>
                    )}
                    {dueText && (
                      <span style={{
                        fontSize: 11,
                        color: isOverdue ? '#EF4444' : 'var(--text-tertiary)',
                        fontWeight: isOverdue ? 600 : 400,
                      }}>
                        {dueText}
                      </span>
                    )}
                  </div>
                </div>

                {/* Priority dot */}
                <div style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: PRIORITY_COLOR[task.priority],
                  flexShrink: 0,
                }} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
