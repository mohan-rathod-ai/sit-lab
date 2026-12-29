'use client';
import { useState, useMemo } from 'react';
import { Plus, CheckCircle2, Circle, Trash2, Clock, Repeat, Flame } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { Task, Priority, TaskCategory } from '@/lib/store';
import { SUBJECTS, SubjectCode } from '@/lib/timetable-data';
import { getDaysUntil, isToday, isTomorrow } from '@/lib/time-utils';
import { MascotBanner } from '@/components/ui/MascotBanner';

type TabId = 'today' | 'practice' | 'upcoming' | 'overdue' | 'completed';

const TABS: { id: TabId; label: string; emoji: string }[] = [
  { id: 'today',     label: 'Today',    emoji: '📅' },
  { id: 'practice',  label: 'Practice', emoji: '💪' },
  { id: 'upcoming',  label: 'Upcoming', emoji: '📋' },
  { id: 'overdue',   label: 'Overdue',  emoji: '⚠️' },
  { id: 'completed', label: 'Done',     emoji: '✅' },
];

const PRIORITY_CONFIG = {
  high:   { color: '#EF4444', label: 'High',   dot: '🔴' },
  medium: { color: '#F59E0B', label: 'Medium', dot: '🟡' },
  low:    { color: '#22C55E', label: 'Low',    dot: '🟢' },
};

export default function TasksPage() {
  const { data, addTask, completeTask, deleteTask } = useApp();
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [showAdd, setShowAdd] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState<SubjectCode | ''>('');
  const [newPriority, setNewPriority] = useState<Priority>('medium');
  const [newCategory, setNewCategory] = useState<TaskCategory>('academic');
  const [newDueDate, setNewDueDate] = useState('');
  const [newDueTime, setNewDueTime] = useState('');
  const [newEstMin, setNewEstMin] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newRecurring, setNewRecurring] = useState<'daily' | 'weekly' | null>(null);
  const [newIsMorning, setNewIsMorning] = useState(false);

  const filteredTasks = useMemo(() => {
    return data.tasks.filter((t) => {
      const dueDate = t.dueDate ? new Date(t.dueDate + 'T00:00:00') : null;
      const days = dueDate ? getDaysUntil(dueDate) : null;

      if (activeTab === 'today') {
        return t.status === 'pending' && t.category === 'academic' && dueDate && isToday(dueDate);
      }
      if (activeTab === 'practice') {
        return t.category === 'practice';
      }
      if (activeTab === 'upcoming') {
        return t.status === 'pending' && t.category === 'academic' && (!dueDate || (days !== null && days > 0));
      }
      if (activeTab === 'overdue') {
        return t.status === 'pending' && dueDate && (days !== null && days < 0);
      }
      if (activeTab === 'completed') {
        return t.status === 'completed';
      }
      return false;
    }).sort((a, b) => {
      const pOrder = { high: 0, medium: 1, low: 2 };
      return pOrder[a.priority] - pOrder[b.priority];
    });
  }, [data.tasks, activeTab]);

  const tabCounts = useMemo(() => {
    return {
      today:     data.tasks.filter(t => t.status === 'pending' && t.category === 'academic' && t.dueDate && isToday(new Date(t.dueDate + 'T00:00:00'))).length,
      practice:  data.tasks.filter(t => t.category === 'practice' && t.status === 'pending').length,
      upcoming:  data.tasks.filter(t => t.status === 'pending' && t.category === 'academic' && (!t.dueDate || getDaysUntil(new Date((t.dueDate ?? '') + 'T00:00:00')) > 0)).length,
      overdue:   data.tasks.filter(t => t.status === 'pending' && t.dueDate && getDaysUntil(new Date(t.dueDate + 'T00:00:00')) < 0).length,
      completed: data.tasks.filter(t => t.status === 'completed').length,
    };
  }, [data.tasks]);

  // Practice streak stats
  const practiceStats = useMemo(() => {
    const practice = data.tasks.filter(t => t.category === 'practice');
    const maxStreak = Math.max(0, ...practice.map(t => t.streakCount ?? 0));
    const pendingCount = practice.filter(t => t.status === 'pending').length;
    const doneToday = practice.filter(t => t.status === 'completed').length;
    return { maxStreak, pendingCount, doneToday };
  }, [data.tasks]);

  const handleAddTask = () => {
    if (!newTitle.trim()) return;
    addTask({
      title: newTitle.trim(),
      subjectId: newSubject as SubjectCode || undefined,
      priority: newPriority,
      category: newCategory,
      dueDate: newDueDate || undefined,
      dueTime: newDueTime || undefined,
      estimatedMinutes: newEstMin ? parseInt(newEstMin) : undefined,
      description: newNotes || undefined,
      status: 'pending',
      recurring: newRecurring,
      isMorningTask: newIsMorning,
      streakCount: 0,
    });
    setNewTitle(''); setNewSubject(''); setNewPriority('medium');
    setNewCategory('academic'); setNewDueDate(''); setNewDueTime('');
    setNewEstMin(''); setNewNotes(''); setNewRecurring(null); setNewIsMorning(false);
    setShowAdd(false);
    setActiveTab(newCategory === 'practice' ? 'practice' : 'today');
  };

  // Today progress
  const todayDone = data.tasks.filter(t => t.status === 'completed' && t.completedAt && new Date(t.completedAt).toDateString() === new Date().toDateString()).length;
  const todayTotal = tabCounts.today + todayDone;
  const todayPct = todayTotal > 0 ? Math.round((todayDone / todayTotal) * 100) : 0;

  return (
    <div className="screen">
      {/* Header */}
      <MascotBanner
        title="Tasks & Streaks"
        subtitle={`${tabCounts.today} due today · ${tabCounts.overdue} overdue · Keep your streak glowing!`}
        mascot="streak"
        actions={
          <button
            id="add-task-btn"
            onClick={() => setShowAdd(!showAdd)}
            className="btn-coin"
            style={{ padding: '7px 14px', fontSize: 12.5 }}
          >
            <Plus size={16} strokeWidth={2.6} style={{ transform: showAdd ? 'rotate(45deg)' : 'none', transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)' }} />
            <span>{showAdd ? 'Close' : 'Add Task'}</span>
          </button>
        }
      />

      {/* Today progress bar */}
      {todayTotal > 0 && (
        <div className="animate-fade-up" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)' }}>
            <span>TODAY&apos;S PROGRESS</span>
            <span style={{ color: todayPct === 100 ? '#10B981' : 'var(--text-secondary)' }}>{todayDone}/{todayTotal} done</span>
          </div>
          <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 3,
              width: `${todayPct}%`,
              background: todayPct === 100
                ? 'linear-gradient(90deg,#10B981,#34D399)'
                : 'linear-gradient(90deg,var(--accent),#A855F7)',
              transition: 'width 0.8s cubic-bezier(0.4,0,0.2,1)',
            }} />
          </div>
        </div>
      )}

      {/* Practice streak banner */}
      {practiceStats.maxStreak > 0 && (
        <div className="animate-fade-up card-gradient press-scale" style={{
          display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16,
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14,
            background: 'linear-gradient(135deg,#F59E0B,#EF4444)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 24, flexShrink: 0,
            boxShadow: '0 4px 12px rgba(239,68,68,0.3)',
          }}>🔥</div>
          <div style={{ flex: 1 }}>
            <div className="gradient-text-warm" style={{ fontSize: 18, fontWeight: 800 }}>
              {practiceStats.maxStreak}-day streak!
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
              {practiceStats.doneToday}/{practiceStats.doneToday + practiceStats.pendingCount} practice done today
            </div>
          </div>
        </div>
      )}

      {/* Add Task Form */}
      {showAdd && (
        <div className="animate-fade-up card" style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>New Task</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="input" placeholder="Task title..." value={newTitle} onChange={e => setNewTitle(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddTask()} autoFocus id="task-title-input" />

            {/* Category */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              {(['academic', 'practice', 'personal'] as TaskCategory[]).map(cat => (
                <button key={cat} onClick={() => setNewCategory(cat)}
                  style={{
                    padding: '10px 4px', borderRadius: 'var(--radius-sm)', fontSize: 11, fontWeight: 700, cursor: 'pointer',
                    border: `2px solid ${newCategory === cat ? 'var(--accent)' : 'var(--border)'}`,
                    background: newCategory === cat ? 'var(--accent)15' : 'var(--bg-surface)',
                    color: newCategory === cat ? 'var(--accent)' : 'var(--text-secondary)',
                  }}>
                  {cat === 'academic' ? '📚' : cat === 'practice' ? '💪' : '🧍'} {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <select className="input" value={newSubject} onChange={e => setNewSubject(e.target.value as SubjectCode)} id="task-subject-select">
                <option value="">No subject</option>
                {Object.values(SUBJECTS).map(s => (
                  <option key={s.id} value={s.id}>
                    {data.settings.subjectOverrides?.[s.id]?.shortName || s.shortName}
                  </option>
                ))}
                {(data.customSubjects ?? []).map(cs => (
                  <option key={cs.id} value={cs.id}>
                    {cs.shortName} ({cs.type === 'lab' ? 'Lab' : 'Theory'})
                  </option>
                ))}
              </select>
              <select className="input" value={newPriority} onChange={e => setNewPriority(e.target.value as Priority)} id="task-priority-select">
                <option value="high">🔴 High</option>
                <option value="medium">🟡 Medium</option>
                <option value="low">🟢 Low</option>
              </select>
            </div>

            {newCategory !== 'practice' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <input className="input" type="date" value={newDueDate} onChange={e => setNewDueDate(e.target.value)} id="task-due-date" />
                <input className="input" type="time" value={newDueTime} onChange={e => setNewDueTime(e.target.value)} id="task-due-time" />
              </div>
            )}

            <input className="input" type="number" placeholder="Est. time (minutes)" value={newEstMin} onChange={e => setNewEstMin(e.target.value)} id="task-est-min" />

            {/* Recurring & morning task options */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {newCategory === 'practice' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {(['daily', 'weekly'] as const).map(r => (
                    <button key={r} onClick={() => setNewRecurring(newRecurring === r ? null : r)}
                      style={{
                        padding: '9px', borderRadius: 'var(--radius-sm)', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                        border: `1.5px solid ${newRecurring === r ? 'var(--accent)' : 'var(--border)'}`,
                        background: newRecurring === r ? 'var(--accent)15' : 'var(--bg-surface)',
                        color: newRecurring === r ? 'var(--accent)' : 'var(--text-secondary)',
                        display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center',
                      }}>
                      <Repeat size={13} /> Repeat {r}
                    </button>
                  ))}
                </div>
              )}

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input
                  type="checkbox" checked={newIsMorning}
                  onChange={e => setNewIsMorning(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
                />
                <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
                  ⏰ Required for morning alarm dismissal
                </span>
              </label>
            </div>

            <textarea className="input" placeholder="Notes..." value={newNotes} onChange={e => setNewNotes(e.target.value)} rows={2} id="task-notes" style={{ resize: 'none' }} />
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn-ghost" onClick={() => setShowAdd(false)} style={{ flex: 1 }} id="cancel-task-btn">Cancel</button>
              <button className="btn-primary" onClick={handleAddTask} style={{ flex: 2 }} id="save-task-btn">Add Task</button>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 6, marginBottom: 20, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 2 }}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            id={`tab-${tab.id}`}
            className={`chip ${activeTab === tab.id ? 'chip-active' : ''}`}
          >
            {tab.emoji} {tab.label}
            {(tabCounts[tab.id] ?? 0) > 0 && (
              <span style={{
                padding: '1px 6px', borderRadius: 10,
                background: activeTab === tab.id ? 'rgba(255,255,255,0.25)' : 'rgba(var(--accent-rgb),0.12)',
                color: activeTab === tab.id ? '#fff' : 'var(--accent)',
                fontSize: 10, fontWeight: 800,
              }}>
                {tabCounts[tab.id]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Task list */}
      {filteredTasks.length === 0 ? (
        <div className="empty-state animate-fade-up">
          <div className="empty-state-icon">
            {activeTab === 'overdue' ? '🎉' : activeTab === 'completed' ? '🏆' : activeTab === 'practice' ? '💪' : '✨'}
          </div>
          <div className="empty-state-title">
            {activeTab === 'overdue' ? 'No overdue tasks!' : activeTab === 'completed' ? 'No completed tasks yet' : activeTab === 'practice' ? 'No practice tasks yet' : "You're all caught up!"}
          </div>
          <div className="empty-state-desc">
            {activeTab === 'practice' ? 'Add daily practice habits to build your streak 🔥' : activeTab === 'today' ? 'Tap + to add your first task' : 'Nothing to show here.'}
          </div>
        </div>
      ) : (
        <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filteredTasks.map((task) => (
            <TaskRow key={task.id} task={task} onComplete={completeTask} onDelete={deleteTask} isCompleted={activeTab === 'completed'} />
          ))}
        </div>
      )}
    </div>
  );
}

function TaskRow({ task, onComplete, onDelete, isCompleted }: { task: Task; onComplete: (id: string) => void; onDelete: (id: string) => void; isCompleted: boolean }) {
  const { data } = useApp();
  const [completing, setCompleting] = useState(false);
  const builtIn = task.subjectId ? SUBJECTS[task.subjectId as SubjectCode] : null;
  const customSub = !builtIn && task.subjectId ? (data.customSubjects ?? []).find(c => c.id === task.subjectId) : null;
  const subject = builtIn
    ? {
        ...builtIn,
        shortName: data.settings.subjectOverrides?.[builtIn.id]?.shortName || builtIn.shortName,
      }
    : customSub
    ? {
        id: customSub.id,
        shortName: customSub.shortName,
        colorHex: customSub.colorHex,
      }
    : null;
  const dueDate = task.dueDate ? new Date(task.dueDate + 'T00:00:00') : null;
  const days = dueDate ? getDaysUntil(dueDate) : null;
  const isOverdue = days !== null && days < 0;
  const dueLabel = dueDate
    ? isToday(dueDate) ? (task.dueTime ?? 'Today')
    : isTomorrow(dueDate) ? 'Tomorrow'
    : isOverdue ? `${Math.abs(days)}d overdue`
    : `${days}d`
    : '';

  const pc = PRIORITY_CONFIG[task.priority];
  const isPractice = task.category === 'practice';

  const handleComplete = () => {
    if (isCompleted || completing) return;
    setCompleting(true);
    setTimeout(() => { onComplete(task.id); setCompleting(false); }, 300);
  };

  return (
    <div
      className="animate-fade-up"
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 0,
        background: 'var(--bg-surface)',
        border: `1px solid ${isOverdue ? '#EF444330' : isPractice ? 'rgba(var(--accent-rgb),0.15)' : 'var(--border)'}`,
        borderRadius: 'var(--radius-md)',
        opacity: isCompleted ? 0.6 : completing ? 0.5 : 1,
        transform: completing ? 'scale(0.97)' : 'none',
        transition: 'all 0.3s cubic-bezier(0.34,1.56,0.64,1)',
        overflow: 'hidden',
      }}
    >
      {/* Priority stripe */}
      <div style={{ width: 4, alignSelf: 'stretch', background: pc.color, flexShrink: 0, opacity: isCompleted ? 0.4 : 0.8 }} />

      <div style={{ display: 'flex', flex: 1, gap: 10, padding: '14px 12px', minWidth: 0 }}>
        {/* Complete button */}
        <button
          onClick={handleComplete}
          aria-label={isCompleted ? 'Completed' : `Complete: ${task.title}`}
          style={{
            background: 'none', border: 'none', padding: 2, marginTop: 1, flexShrink: 0,
            cursor: isCompleted ? 'default' : 'pointer',
            color: isCompleted || completing ? '#22C55E' : 'var(--text-tertiary)',
            transition: 'color 0.2s, transform 0.2s',
            transform: completing ? 'scale(1.3)' : 'none',
          }}
        >
          {isCompleted || completing ? <CheckCircle2 size={20} /> : <Circle size={20} />}
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {task.isMorningTask && <span title="Morning alarm task" style={{ fontSize: 12 }}>⏰</span>}
            <div style={{
              fontSize: 14, fontWeight: 600, color: 'var(--text-primary)',
              textDecoration: isCompleted ? 'line-through' : 'none',
              opacity: isCompleted ? 0.7 : 1,
            }}>
              {task.title}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7, alignItems: 'center' }}>
            {subject && (
              <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: subject.colorHex + '20', color: subject.colorHex }}>
                {subject.shortName}
              </span>
            )}
            {isPractice && (
              <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: 'rgba(var(--accent-rgb),0.12)', color: 'var(--accent)' }}>
                💪 Practice
              </span>
            )}
            {(task.streakCount ?? 0) > 0 && (
              <span style={{ fontSize: 10, fontWeight: 800, color: '#D97706', display: 'flex', alignItems: 'center', gap: 3 }}>
                <Flame size={10} /> {task.streakCount}d
              </span>
            )}
            {task.recurring && (
              <span style={{ fontSize: 10, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 3 }}>
                <Repeat size={10} /> {task.recurring}
              </span>
            )}
            {dueLabel && (
              <span style={{ fontSize: 11, color: isOverdue ? '#EF4444' : 'var(--text-tertiary)', fontWeight: isOverdue ? 700 : 400, display: 'flex', alignItems: 'center', gap: 2 }}>
                <Clock size={10} /> {dueLabel}
              </span>
            )}
          </div>
        </div>

        <button
          onClick={() => onDelete(task.id)}
          aria-label={`Delete task: ${task.title}`}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 4, flexShrink: 0, transition: 'color 0.15s' }}
          onMouseEnter={e => (e.currentTarget.style.color = '#EF4444')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-tertiary)')}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
