'use client';
import { use, useEffect, useState, useMemo } from 'react';
import { ArrowLeft, Phone, Mail, MapPin, BookOpen, Clock, Calendar, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import {
  FACULTY_BY_ID,
  SUBJECT_RECORDS,
  COLLEGE_WORKING_HOURS,
  DayOfWeek,
} from '@/lib/faculty-data';
import {
  getCurrentFacultyStatus,
  getFacultyWeeklySchedule,
  getFacultyFreePeriods,
  STATUS_CONFIG,
  FacultyStatusResult,
  ScheduledPeriod,
  SlotType,
} from '@/lib/faculty-engine';
import { formatTime12 } from '@/lib/time-utils';
import { DAY_NAMES, DAY_SHORT } from '@/lib/timetable-data';

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status, large }: { status: SlotType; large?: boolean }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: large ? '8px 16px' : '4px 10px',
      borderRadius: 20,
      fontSize: large ? 15 : 11,
      fontWeight: 700,
      background: cfg.color + '20',
      color: cfg.color,
      border: `1.5px solid ${cfg.color}40`,
    }}>
      {cfg.emoji} {cfg.label}
    </span>
  );
}

// ─── Timeline Period Block ────────────────────────────────────────────────────

function PeriodBlock({ period, isCurrent }: { period: ScheduledPeriod; isCurrent: boolean }) {
  const cfg = STATUS_CONFIG[period.type];
  const durationMin = Math.round(
    (parseInt(period.endTime.split(':')[0]) * 60 + parseInt(period.endTime.split(':')[1])) -
    (parseInt(period.startTime.split(':')[0]) * 60 + parseInt(period.startTime.split(':')[1]))
  );

  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 12,
      padding: '14px 14px',
      background: isCurrent ? cfg.color + '12' : 'var(--bg-surface)',
      border: `1.5px solid ${isCurrent ? cfg.color + '60' : 'var(--border)'}`,
      borderRadius: 'var(--radius-md)',
      transition: 'all 0.2s ease',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Left accent bar */}
      <div style={{
        position: 'absolute', left: 0, top: 0, bottom: 0, width: 4,
        background: cfg.color,
        borderRadius: '4px 0 0 4px',
      }} />

      {/* Time column */}
      <div style={{ minWidth: 70, paddingLeft: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
          {formatTime12(period.startTime)}
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 1 }}>
          {formatTime12(period.endTime)}
        </div>
        <div style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 3 }}>
          {durationMin}min
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <StatusBadge status={period.type} />
          {isCurrent && (
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '2px 7px',
              background: cfg.color, color: 'white', borderRadius: 10,
            }}>
              NOW
            </span>
          )}
        </div>

        {period.subjectName && (
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 4 }}>
            {period.subjectName}
          </div>
        )}
        {period.subjectCode && (
          <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>
            Code: {period.subjectCode}
          </div>
        )}
        {period.room && (
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={10} /> {period.room}
          </div>
        )}
        {period.labGroup && (
          <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>
            Group: {period.labGroup}
          </div>
        )}
        {period.type === 'FREE' && (
          <div style={{ fontSize: 11, color: '#10B981', marginTop: 4, fontWeight: 600 }}>
            ✅ Scheduled free — may be available to meet
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Week Grid ────────────────────────────────────────────────────────────────

function WeekGrid({ facultyId }: { facultyId: string }) {
  const WORKING_DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6];
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => {
    const today = new Date().getDay() as DayOfWeek;
    return WORKING_DAYS.includes(today) ? today : 1;
  });

  const daySchedule = useMemo(() => {
    try {
      const weekly = getFacultyWeeklySchedule(facultyId);
      return weekly.week[selectedDay] ?? [];
    } catch {
      return [];
    }
  }, [facultyId, selectedDay]);

  const today = new Date().getDay() as DayOfWeek;

  return (
    <div>
      {/* Day selector */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, marginBottom: 16, scrollbarWidth: 'none' }}>
        {WORKING_DAYS.map(day => {
          const isActive = day === selectedDay;
          const isToday = day === today;
          const slots = getFacultyFreePeriods(facultyId, day).length;
          return (
            <button key={day} onClick={() => setSelectedDay(day)} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
              padding: '8px 14px', borderRadius: 'var(--radius-md)', flexShrink: 0,
              background: isActive ? 'var(--accent)' : 'var(--bg-surface)',
              border: `1.5px solid ${isActive ? 'var(--accent)' : isToday ? 'var(--accent)' : 'var(--border)'}`,
              color: isActive ? 'white' : isToday ? 'var(--accent)' : 'var(--text-secondary)',
              cursor: 'pointer', transition: 'all 0.2s cubic-bezier(0.34,1.56,0.64,1)',
              boxShadow: isActive ? '0 4px 12px rgba(var(--accent-rgb),0.3)' : 'none',
            }}>
              <span style={{ fontSize: 11, fontWeight: 700 }}>{DAY_SHORT[day]}</span>
              <span style={{ fontSize: 9, opacity: 0.8 }}>{slots} free</span>
            </button>
          );
        })}
      </div>

      {/* Schedule for selected day */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {daySchedule.map((period, i) => (
          <PeriodBlock key={i} period={period} isCurrent={false} />
        ))}
        {daySchedule.length === 0 && (
          <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-tertiary)', fontSize: 13 }}>
            No schedule data for this day
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Free Time Finder ─────────────────────────────────────────────────────────

function FreeTimeFinder({ facultyId }: { facultyId: string }) {
  const [view, setView] = useState<'today' | 'tomorrow' | 'week'>('today');

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const getDayOfWeek = (d: Date): DayOfWeek => d.getDay() as DayOfWeek;

  const periods = useMemo(() => {
    if (view === 'today') {
      return { label: 'Today', day: getDayOfWeek(today), periods: getFacultyFreePeriods(facultyId, getDayOfWeek(today)) };
    }
    if (view === 'tomorrow') {
      return { label: 'Tomorrow', day: getDayOfWeek(tomorrow), periods: getFacultyFreePeriods(facultyId, getDayOfWeek(tomorrow)) };
    }
    // This week — all days
    return null;
  }, [facultyId, view]);

  const weekPeriods = useMemo(() => {
    if (view !== 'week') return [];
    const result: { dayName: string; day: DayOfWeek; periods: ScheduledPeriod[] }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      const day = d.getDay() as DayOfWeek;
      if (![1, 2, 3, 4, 5, 6].includes(day)) continue;
      const fp = getFacultyFreePeriods(facultyId, day);
      if (fp.length > 0) {
        result.push({ dayName: DAY_NAMES[day], day, periods: fp });
      }
    }
    return result;
  }, [facultyId, view]);

  return (
    <div>
      {/* View selector */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {(['today', 'tomorrow', 'week'] as const).map(v => (
          <button key={v} onClick={() => setView(v)} style={{
            flex: 1, padding: '9px', borderRadius: 'var(--radius-sm)',
            fontSize: 12, fontWeight: 700, cursor: 'pointer',
            background: view === v ? 'var(--accent)' : 'var(--bg-surface)',
            border: `1.5px solid ${view === v ? 'var(--accent)' : 'var(--border)'}`,
            color: view === v ? 'white' : 'var(--text-secondary)',
            transition: 'all 0.2s ease',
          }}>
            {v === 'today' ? 'Today' : v === 'tomorrow' ? 'Tomorrow' : 'This Week'}
          </button>
        ))}
      </div>

      {/* Results */}
      {view !== 'week' && periods && (
        <>
          {periods.periods.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-tertiary)', fontSize: 13 }}>
              No free periods on {periods.label}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {periods.periods.map((p, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '12px 16px',
                  background: '#10B98110', border: '1px solid #10B98130',
                  borderRadius: 'var(--radius-md)',
                }}>
                  <span style={{ fontSize: 18 }}>🟢</span>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#10B981' }}>
                      {formatTime12(p.startTime)} – {formatTime12(p.endTime)}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                      Scheduled as free according to timetable
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {view === 'week' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {weekPeriods.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-tertiary)', fontSize: 13 }}>
              No upcoming free periods this week
            </div>
          ) : weekPeriods.map(({ dayName, periods }) => (
            <div key={dayName}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {dayName}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {periods.map((p, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '10px 14px',
                    background: '#10B98110', border: '1px solid #10B98130',
                    borderRadius: 10,
                  }}>
                    <span>🟢</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#10B981' }}>
                      {formatTime12(p.startTime)} – {formatTime12(p.endTime)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FacultyProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const faculty = FACULTY_BY_ID[id];
  const [status, setStatus] = useState<FacultyStatusResult | null>(null);
  const [activeTab, setActiveTab] = useState<'today' | 'week' | 'meet'>('today');

  const subjects = useMemo(
    () => SUBJECT_RECORDS.filter(s => s.facultyId === id),
    [id],
  );

  useEffect(() => {
    if (!faculty) return;
    try {
      setStatus(getCurrentFacultyStatus(id));
    } catch { /* ignore */ }
  }, [id, faculty]);

  if (!faculty) {
    return (
      <div className="screen" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>😕</div>
        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>Faculty Not Found</div>
        <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 6, marginBottom: 24 }}>
          This faculty member is not in the official records.
        </div>
        <Link href="/faculty" style={{
          padding: '12px 24px', background: 'var(--accent)', color: 'white',
          borderRadius: 'var(--radius-md)', textDecoration: 'none', fontWeight: 700,
        }}>
          ← Back to Faculty
        </Link>
      </div>
    );
  }

  const initials = faculty.name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('');

  // Find which period is currently active
  const currentPeriod = status?.currentPeriod ?? null;
  const todaySchedule = status?.fullDaySchedule ?? [];
  const today = new Date().getDay() as DayOfWeek;
  const currentTimeMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  return (
    <div className="screen">
      {/* Back button */}
      <div className="animate-fade-up" style={{ marginBottom: 16 }}>
        <Link href="/faculty" style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          fontSize: 13, color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600,
        }}>
          <ArrowLeft size={15} /> Back to Faculty
        </Link>
      </div>

      {/* Profile Hero */}
      <div className="animate-fade-up" style={{
        background: 'var(--bg-surface)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)', padding: '24px', marginBottom: 20,
        position: 'relative', overflow: 'hidden',
      }}>
        {/* Background gradient */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: 80,
          background: 'linear-gradient(135deg, rgba(var(--accent-rgb),0.12), rgba(168,85,247,0.08))',
          pointerEvents: 'none',
        }} />

        {/* Avatar + Name */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, position: 'relative' }}>
          <div style={{
            width: 64, height: 64, borderRadius: 18, flexShrink: 0,
            background: 'linear-gradient(135deg, var(--accent), #A855F7)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 22, fontWeight: 800, color: 'white',
            boxShadow: '0 8px 24px rgba(var(--accent-rgb), 0.3)',
          }}>
            {initials}
          </div>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2, letterSpacing: '-0.01em' }}>
              {faculty.name}
            </h1>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
              {faculty.designation ?? 'Faculty'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
              {faculty.department}
            </div>
          </div>
        </div>

        {/* Current Status */}
        {status && (
          <div style={{ marginTop: 18 }}>
            <StatusBadge status={status.currentStatus} large />
            {status.currentStatus === 'FREE' && status.currentPeriod && (
              <div style={{ marginTop: 10, fontSize: 13, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={13} />
                <span>
                  Free: {formatTime12(status.currentPeriod.startTime)} – {formatTime12(status.currentPeriod.endTime)}
                </span>
              </div>
            )}
            {(status.currentStatus === 'CLASS' || status.currentStatus === 'LAB') && status.currentPeriod && (
              <div style={{ marginTop: 10, fontSize: 13, color: 'var(--text-secondary)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <BookOpen size={13} />
                  <span>{status.currentPeriod.subjectName}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <Clock size={13} />
                  <span>{formatTime12(status.currentPeriod.startTime)} – {formatTime12(status.currentPeriod.endTime)}</span>
                  {status.currentPeriod.room && <span>· {status.currentPeriod.room}</span>}
                </div>
              </div>
            )}
            {status.nextClass && (
              <div style={{
                marginTop: 12, padding: '10px 14px',
                background: 'var(--bg-base)', border: '1px solid var(--border)',
                borderRadius: 10, fontSize: 12,
              }}>
                <div style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 2 }}>Next class:</div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  📚 {status.nextClass.subjectName ?? status.nextClass.label}
                </div>
                <div style={{ color: 'var(--text-tertiary)', marginTop: 3 }}>
                  {formatTime12(status.nextClass.startTime)} – {formatTime12(status.nextClass.endTime)}
                  {status.nextClass.room && ` · ${status.nextClass.room}`}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Subjects taught */}
        {subjects.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
              Subjects
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {subjects.map(s => (
                <span key={s.id} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  padding: '5px 12px', borderRadius: 20,
                  background: s.colorHex + '15', border: `1px solid ${s.colorHex}40`,
                  fontSize: 11, fontWeight: 600, color: s.colorHex,
                }}>
                  {s.icon} {s.shortName}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Contact */}
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>
            Contact
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: faculty.email ? 'var(--text-secondary)' : 'var(--text-tertiary)' }}>
            <Mail size={13} />
            {faculty.email ?? 'Official email not available in current records'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: faculty.phone ? 'var(--text-secondary)' : 'var(--text-tertiary)' }}>
            <Phone size={13} />
            {faculty.phone ?? 'Official phone number not available'}
          </div>
          {faculty.office && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
              <MapPin size={13} /> {faculty.office}
            </div>
          )}
        </div>
      </div>

      {/* Source note */}
      <div className="animate-fade-up" style={{
        padding: '10px 14px', background: 'var(--bg-surface)',
        border: '1px solid var(--border)', borderRadius: 10,
        fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 20,
        display: 'flex', gap: 8,
      }}>
        <AlertCircle size={12} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          📄 Source: SIT CSE III Sem Master Timetable 2026-27 (Section M) ·
          Scheduled availability only — not physical location
        </span>
      </div>

      {/* Tab switcher */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {(['today', 'week', 'meet'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            flex: 1, padding: '11px', borderRadius: 'var(--radius-md)',
            fontSize: 12, fontWeight: 700, cursor: 'pointer',
            background: activeTab === tab ? 'var(--accent)' : 'var(--bg-surface)',
            border: `1.5px solid ${activeTab === tab ? 'var(--accent)' : 'var(--border)'}`,
            color: activeTab === tab ? 'white' : 'var(--text-secondary)',
            transition: 'all 0.2s ease',
          }}>
            {tab === 'today' ? '📅 Today' : tab === 'week' ? '📆 Week' : '🤝 Meet'}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'today' && (
        <div className="animate-fade-up">
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {DAY_NAMES[today]}'s Schedule
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {todaySchedule.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-tertiary)', fontSize: 13 }}>
                No schedule available for today
              </div>
            ) : (
              todaySchedule.map((period, i) => {
                const periodStartMin = parseInt(period.startTime.split(':')[0]) * 60 + parseInt(period.startTime.split(':')[1]);
                const periodEndMin = parseInt(period.endTime.split(':')[0]) * 60 + parseInt(period.endTime.split(':')[1]);
                const isCurrent = currentTimeMinutes >= periodStartMin && currentTimeMinutes < periodEndMin;
                return <PeriodBlock key={i} period={period} isCurrent={isCurrent} />;
              })
            )}
          </div>
        </div>
      )}

      {activeTab === 'week' && (
        <div className="animate-fade-up">
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 16, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Weekly Schedule
          </div>
          <WeekGrid facultyId={id} />
        </div>
      )}

      {activeTab === 'meet' && (
        <div className="animate-fade-up">
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 16, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            When Can I Meet {faculty.name.split(' ')[0]}?
          </div>
          <FreeTimeFinder facultyId={id} />
        </div>
      )}

      <div style={{ height: 24 }} />
    </div>
  );
}
