'use client';
import { useState, useMemo } from 'react';
import { Plus, CheckCircle2, Circle, Trash2, Clock, Repeat, Flame } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { Task, Priority, TaskCategory } from '@/lib/store';
import { SUBJECTS, SubjectCode } from '@/lib/timetable-data';
import { getDaysUntil, isToday, isTomorrow } from '@/lib/time-utils';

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

  return (
    <div className="screen">
      {/* Header */}
      <div className="animate-fade-up" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>Tasks</h1>
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
            {tabCounts.today} due today · {tabCounts.overdue} overdue
          </p>
        </div>
        <button
          id="add-task-btn"
          onClick={() => setShowAdd(!showAdd)}
          aria-label="Add new task"
          style={{
            width: 42, height: 42, borderRadius: '50%', background: 'var(--accent)', border: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(var(--accent-rgb),0.35)',
          }}
        >
          <Plus size={20} color="white" strokeWidth={2.5} style={{ transform: showAdd ? 'rotate(45deg)' : 'none', transition: 'transform 0.2s' }} />
        </button>
      </div>

      {/* Practice streak banner */}
      {practiceStats.maxStreak > 0 && (
        <div className="animate-fade-up" style={{
          display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', marginBottom: 16,
          background: 'linear-gradient(135deg, #FEF3C7, #FFFBEB)',
          border: '1px solid #FCD34D', borderRadius: 'var(--radius-md)',
        }}>
          <span style={{ fontSize: 28 }}>🔥</span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#92400E' }}>
              {practiceStats.maxStreak}-day streak!
            </div>
            <div style={{ fontSize: 12, color: '#B45309' }}>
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
                {Object.values(SUBJECTS).map(s => <option key={s.id} value={s.id}>{s.shortName}</option>)}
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
      <div className="animate-fade-up" style={{ display: 'flex', gap: 6, marginBottom: 20, overflowX: 'auto', scrollbarWidth: 'none' }}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            id={`tab-${tab.id}`}
            style={{
              padding: '8px 14px', borderRadius: 'var(--radius-pill)', flexShrink: 0,
              border: `1.5px solid ${activeTab === tab.id ? 'var(--accent)' : 'var(--border)'}`,
              background: activeTab === tab.id ? 'var(--accent)' : 'var(--bg-surface)',
              color: activeTab === tab.id ? 'white' : 'var(--text-secondary)',
              fontSize: 12, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 5, transition: 'all 0.15s ease',
            }}
          >
            {tab.emoji} {tab.label}
            {(tabCounts[tab.id] ?? 0) > 0 && (
              <span style={{
                padding: '1px 6px', borderRadius: 'var(--radius-pill)',
                background: activeTab === tab.id ? 'rgba(255,255,255,0.25)' : 'var(--bg-base)',
                fontSize: 10, fontWeight: 700,
              }}>
                {tabCounts[tab.id]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Task list */}
      {filteredTasks.length === 0 ? (
        <div className="animate-fade-up" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <div style={{ fontSize: 40 }}>
            {activeTab === 'overdue' ? '🎉' : activeTab === 'completed' ? '🏆' : activeTab === 'practice' ? '💪' : '✨'}
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 12 }}>
            {activeTab === 'overdue' ? 'No overdue tasks!' : activeTab === 'completed' ? 'No completed tasks yet' : activeTab === 'practice' ? 'No practice tasks yet' : "You're all caught up!"}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            {activeTab === 'practice' ? 'Add daily practice habits to build your streak' : activeTab === 'today' ? 'Add a task to get started' : 'Nothing here.'}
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
  const subject = task.subjectId ? SUBJECTS[task.subjectId] : null;
  const dueDate = task.dueDate ? new Date(task.dueDate + 'T00:00:00') : null;
  const days = dueDate ? getDaysUntil(dueDate) : null;
  const dueLabel = dueDate
    ? isToday(dueDate) ? (task.dueTime ?? 'Today')
    : isTomorrow(dueDate) ? 'Tomorrow'
    : days !== null && days < 0 ? `${Math.abs(days)}d overdue`
    : `${days}d`
    : '';

  const pc = PRIORITY_CONFIG[task.priority];
  const isPractice = task.category === 'practice';

  return (
    <div className="animate-fade-up" style={{
      display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px',
      background: 'var(--bg-surface)',
      border: `1px solid ${isPractice && task.status === 'pending' ? 'var(--accent)25' : 'var(--border)'}`,
      borderRadius: 'var(--radius-md)',
      opacity: isCompleted ? 0.65 : 1,
    }}>
      <button
        onClick={() => !isCompleted && onComplete(task.id)}
        aria-label={isCompleted ? 'Completed' : `Complete: ${task.title}`}
        style={{ background: 'none', border: 'none', cursor: isCompleted ? 'default' : 'pointer', color: isCompleted ? '#22C55E' : 'var(--text-tertiary)', padding: 2, marginTop: 1, flexShrink: 0 }}
      >
        {isCompleted ? <CheckCircle2 size={20} /> : <Circle size={20} />}
      </button>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {task.isMorningTask && <span title="Morning alarm task" style={{ fontSize: 12 }}>⏰</span>}
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', textDecoration: isCompleted ? 'line-through' : 'none' }}>
            {task.title}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6, alignItems: 'center' }}>
          {subject && (
            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 'var(--radius-pill)', background: subject.colorHex + '20', color: subject.colorHex }}>
              {subject.shortName}
            </span>
          )}
          {isPractice && (
            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 'var(--radius-pill)', background: '#7C3AED15', color: '#7C3AED', display: 'flex', alignItems: 'center', gap: 3 }}>
              💪 Practice
            </span>
          )}
          <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 'var(--radius-pill)', background: pc.color + '18', color: pc.color }}>
            {pc.dot} {pc.label}
          </span>
          {task.recurring && (
            <span style={{ fontSize: 10, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 3 }}>
              <Repeat size={10} /> {task.recurring}
            </span>
          )}
          {(task.streakCount ?? 0) > 0 && (
            <span style={{ fontSize: 10, fontWeight: 700, color: '#D97706', display: 'flex', alignItems: 'center', gap: 3 }}>
              <Flame size={10} /> {task.streakCount}d
            </span>
          )}
          {dueLabel && (
            <span style={{ fontSize: 11, color: days !== null && days < 0 ? '#EF4444' : 'var(--text-tertiary)', fontWeight: days !== null && days < 0 ? 600 : 400 }}>
              <Clock size={10} style={{ verticalAlign: 'middle', marginRight: 2 }} />
              {dueLabel}
            </span>
          )}
          {task.estimatedMinutes && (
            <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>~{task.estimatedMinutes}min</span>
          )}
        </div>
      </div>

      <button
        onClick={() => onDelete(task.id)}
        aria-label={`Delete task: ${task.title}`}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 4, flexShrink: 0 }}
        onMouseEnter={e => (e.currentTarget.style.color = '#EF4444')}
        onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-tertiary)')}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}
