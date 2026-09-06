'use client';
import { useState, useMemo } from 'react';
import { MapPin, User2, Clock, Calendar, Download, ExternalLink } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SUBJECTS, DAY_SHORT, TimetableEntry } from '@/lib/timetable-data';
import { getTodayClasses, formatTimeRange, getDayOfWeek } from '@/lib/time-utils';
import { ACADEMIC_CALENDAR_2026_27, EVENT_TYPE_CONFIG, daysUntil } from '@/lib/academic-calendar';

const WORKING_DAYS = [1, 2, 3, 4, 5, 6];

// Generate Google Calendar URL for an event
function gcalUrl(title: string, startDate: string, endDate?: string, description?: string): string {
  const fmt = (d: string) => d.replace(/-/g, '');
  const start = fmt(startDate);
  const end = endDate ? fmt(endDate) : fmt(startDate);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    details: description || title,
    location: 'SIT Tumakuru',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// Generate ICS file content
function generateICS(events: typeof ACADEMIC_CALENDAR_2026_27): string {
  const fmt = (d: string) => d.replace(/-/g, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ClassFlow AI//SIT Academic Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:SIT Academic Calendar 2026-27',
  ];
  events.forEach(e => {
    lines.push(
      'BEGIN:VEVENT',
      `DTSTART;VALUE=DATE:${fmt(e.startDate)}`,
      `DTEND;VALUE=DATE:${fmt(e.endDate ?? e.startDate)}`,
      `SUMMARY:${e.title}`,
      `DESCRIPTION:${e.description || ''}`,
      `LOCATION:SIT Tumakuru`,
      `UID:${e.id}@classflow-sit`,
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export default function SchedulePage() {
  const { data } = useApp();
  const today = getDayOfWeek();
  const defaultDay = WORKING_DAYS.includes(today) ? today : 1;
  const [selectedDay, setSelectedDay] = useState<number>(defaultDay);
  const [view, setView] = useState<'timetable' | 'events'>('timetable');

  const dayClasses = useMemo(() => getTodayClasses(data.timetable, selectedDay), [data.timetable, selectedDay]);

  const upcomingEvents = useMemo(() => {
    return ACADEMIC_CALENDAR_2026_27
      .map(e => ({ ...e, days: daysUntil(e.startDate) }))
      .filter(e => e.days >= -7)
      .sort((a, b) => a.days - b.days);
  }, []);

  const downloadICS = () => {
    const ics = generateICS(ACADEMIC_CALENDAR_2026_27);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'SIT-Academic-Calendar-2026-27.ics'; a.click();
  };

  return (
    <div className="screen">
      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>Schedule</h1>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
          V Sem · Section M · SIT Tumakuru
        </p>
      </div>

      {/* View toggle */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <button onClick={() => setView('timetable')} style={{
          flex: 1, padding: '11px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 700, cursor: 'pointer',
          border: `1.5px solid ${view === 'timetable' ? 'var(--accent)' : 'var(--border)'}`,
          background: view === 'timetable' ? 'var(--accent)' : 'var(--bg-surface)',
          color: view === 'timetable' ? 'white' : 'var(--text-secondary)',
        }}>📚 Timetable</button>
        <button onClick={() => setView('events')} style={{
          flex: 1, padding: '11px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 700, cursor: 'pointer',
          border: `1.5px solid ${view === 'events' ? 'var(--accent)' : 'var(--border)'}`,
          background: view === 'events' ? 'var(--accent)' : 'var(--bg-surface)',
          color: view === 'events' ? 'white' : 'var(--text-secondary)',
        }}>📅 Academic Events</button>
      </div>

      {view === 'timetable' ? (
        <>
          {/* Day selector */}
          <div className="animate-fade-up" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, marginBottom: 20, scrollbarWidth: 'none' }}>
            {WORKING_DAYS.map((day) => {
              const isActive = day === selectedDay;
              const isToday = day === today;
              const dayClsCount = getTodayClasses(data.timetable, day).length;
              return (
                <button key={day} onClick={() => setSelectedDay(day)} aria-label={`${DAY_SHORT[day]} schedule`}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '10px 16px',
                    borderRadius: 'var(--radius-md)',
                    background: isActive ? 'var(--accent)' : 'var(--bg-surface)',
                    border: `1px solid ${isActive ? 'var(--accent)' : isToday ? 'var(--accent)' : 'var(--border)'}`,
                    color: isActive ? 'white' : isToday ? 'var(--accent)' : 'var(--text-secondary)',
                    cursor: 'pointer', flexShrink: 0,
                    transition: 'all 0.2s cubic-bezier(0.34,1.56,0.64,1)',
                    boxShadow: isActive ? '0 4px 12px rgba(var(--accent-rgb),0.3)' : 'none',
                  }}>
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.04em' }}>{DAY_SHORT[day]}</span>
                  <span style={{ width: 20, height: 20, borderRadius: '50%', background: isActive ? 'rgba(255,255,255,0.25)' : 'var(--bg-base)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700 }}>
                    {dayClsCount}
                  </span>
                </button>
              );
            })}
          </div>

          {dayClasses.length === 0 ? (
            <div className="animate-fade-up" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🎉</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>No classes</div>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 6 }}>Free day! Perfect for self-study.</div>
            </div>
          ) : (
            <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {dayClasses.map(entry => <ClassCard key={entry.id} entry={entry} />)}
            </div>
          )}

          {dayClasses.length > 0 && (
            <div className="animate-fade-up" style={{ marginTop: 20, padding: '16px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', display: 'flex', gap: 24, justifyContent: 'center' }}>
              <Stat label="Classes" value={dayClasses.filter(c => c.type === 'Lecture').length} />
              <Stat label="Labs" value={dayClasses.filter(c => c.type === 'Lab').length} />
              <Stat label="Tutorials" value={dayClasses.filter(c => c.type === 'Tutorial').length} />
              <Stat label="Free" value={dayClasses.filter(c => c.type === 'Study Hour').length} />
            </div>
          )}
        </>
      ) : (
        <>
          {/* Google Calendar & ICS export */}
          <div className="animate-fade-up" style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
            <button onClick={downloadICS} className="btn-ghost" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }} id="export-ics">
              <Download size={15} /> Export .ics
            </button>
            <a
              href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent('https://sims.sit.ac.in/')}`}
              target="_blank" rel="noopener noreferrer"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px 16px', background: '#4285F415', border: '1px solid #4285F430', borderRadius: 'var(--radius-sm)', color: '#4285F4', textDecoration: 'none', fontSize: 12, fontWeight: 600 }}
            >
              <ExternalLink size={15} /> Google Calendar
            </a>
          </div>

          {/* Add all events to Google Calendar */}
          <div className="animate-fade-up" style={{
            padding: '16px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', marginBottom: 20,
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>📅 Add to Google Calendar</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {ACADEMIC_CALENDAR_2026_27.filter(e => e.isKeyDate).map(e => (
                <a
                  key={e.id}
                  href={gcalUrl(e.title, e.startDate, e.endDate, e.description)}
                  target="_blank" rel="noopener noreferrer"
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
                    background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 10,
                    textDecoration: 'none', color: 'var(--text-primary)', fontSize: 13, fontWeight: 500,
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span style={{ fontSize: 16 }}>{EVENT_TYPE_CONFIG[e.type].emoji}</span>
                  <span style={{ flex: 1 }}>{e.title}</span>
                  <ExternalLink size={13} color="var(--text-tertiary)" />
                </a>
              ))}
            </div>
          </div>

          {/* Events list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {upcomingEvents.map(event => {
              const config = EVENT_TYPE_CONFIG[event.type];
              const { days } = event;
              return (
                <div key={event.id} className="animate-fade-up" style={{
                  background: 'var(--bg-surface)', border: `1px solid ${event.isKeyDate ? config.color + '30' : 'var(--border)'}`,
                  borderRadius: 'var(--radius-md)', overflow: 'hidden', display: 'flex',
                }}>
                  <div style={{ width: 4, background: config.color, flexShrink: 0 }} />
                  <div style={{ flex: 1, padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                          {config.emoji} {event.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
                          {event.startDate}{event.endDate && event.endDate !== event.startDate ? ` → ${event.endDate}` : ''}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 800, color: days <= 0 ? '#EF4444' : days <= 7 ? '#D97706' : config.color }}>
                          {days < 0 ? 'Ongoing' : days === 0 ? 'Today!' : `${days}d`}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 22, fontWeight: 800, color: value > 0 ? 'var(--accent)' : 'var(--text-tertiary)' }}>{value}</div>
      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600, marginTop: 2 }}>{label}</div>
    </div>
  );
}

function ClassCard({ entry }: { entry: TimetableEntry }) {
  const subject = SUBJECTS[entry.subjectId];
  const TYPE_COLORS: Record<string, string> = {
    Lecture: '#2563EB', Lab: '#7C3AED', Tutorial: '#059669', 'Study Hour': '#D97706',
  };
  return (
    <div className="animate-fade-up" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', display: 'flex' }}>
      <div style={{ width: 5, background: subject.colorHex, flexShrink: 0 }} />
      <div style={{ flex: 1, padding: '16px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{ fontSize: 20 }}>{subject.icon}</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                {subject.name.length > 35 ? subject.shortName : subject.name}
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Clock size={12} />{formatTimeRange(entry.startTime, entry.endTime)}
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                <MapPin size={12} />{entry.room ?? subject.room}
              </span>
            </div>
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <User2 size={12} />{entry.faculty ?? subject.faculty}
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 'var(--radius-pill)', fontSize: 10, fontWeight: 700, letterSpacing: '0.04em', background: (TYPE_COLORS[entry.type] ?? '#888') + '18', color: TYPE_COLORS[entry.type] ?? '#888' }}>
              {entry.type}
            </span>
            <div style={{ marginTop: 6, fontSize: 10, color: 'var(--text-tertiary)' }}>{subject.code}</div>
          </div>
        </div>
        {entry.notes && (
          <div style={{ marginTop: 10, padding: '6px 10px', background: 'var(--bg-base)', borderRadius: 8, fontSize: 11, color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
            📝 {entry.notes}
          </div>
        )}
      </div>
    </div>
  );
}
