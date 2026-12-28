'use client';
import { useState, useMemo } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  ACADEMIC_CALENDAR_2026_27, EVENT_TYPE_CONFIG, EventType,
  daysUntil, formatCalendarDate, formatCountdown, getEventsForDate
} from '@/lib/academic-calendar';

const ALL_MONTHS = [
  '2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02',
];

const MONTH_LABELS: Record<string, string> = {
  '2026-09': 'Sep 2026', '2026-10': 'Oct 2026', '2026-11': 'Nov 2026',
  '2026-12': 'Dec 2026', '2027-01': 'Jan 2027', '2027-02': 'Feb 2027',
};

const TYPE_FILTERS: { id: EventType | 'all'; label: string; emoji: string }[] = [
  { id: 'all',      label: 'All',      emoji: '📋' },
  { id: 'test',     label: 'Tests',    emoji: '📝' },
  { id: 'exam',     label: 'Exams',    emoji: '🎓' },
  { id: 'holiday',  label: 'Holidays', emoji: '🌴' },
  { id: 'cultural', label: 'Events',   emoji: '🎭' },
  { id: 'important',label: 'Important',emoji: '⚡' },
];

export default function CalendarPage() {
  const [selectedMonth, setSelectedMonth] = useState('2026-09');
  const [typeFilter, setTypeFilter] = useState<EventType | 'all'>('all');

  const monthIdx = ALL_MONTHS.indexOf(selectedMonth);

  const filteredEvents = useMemo(() => {
    return ACADEMIC_CALENDAR_2026_27.filter(e => {
      const start = e.startDate.slice(0, 7);
      const end = (e.endDate ?? e.startDate).slice(0, 7);
      const inMonth = start <= selectedMonth && end >= selectedMonth;
      const matchType = typeFilter === 'all' || e.type === typeFilter;
      return inMonth && matchType;
    }).sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [selectedMonth, typeFilter]);

  // Key countdown events (global, not filtered)
  const keyEvents = useMemo(() => {
    return ACADEMIC_CALENDAR_2026_27
      .filter(e => e.isKeyDate)
      .map(e => ({ event: e, days: daysUntil(e.startDate) }))
      .filter(e => e.days >= -30)
      .sort((a, b) => a.days - b.days)
      .slice(0, 5);
  }, []);

  return (
    <div className="screen">
      {/* Header */}
      <div className="subpage-hero" style={{ background: 'radial-gradient(circle at 86% 35%, rgba(165, 180, 252, 0.42), transparent 46%), linear-gradient(142deg, #4F7BFF 0%, #1D5CE5 58%, #1341B3 100%)' }}>
        <div style={{ position: 'relative', zIndex: 2, flex: 1, minWidth: 0 }}>
          <h1 className="font-display" style={{ fontSize: 'clamp(1.5rem, 3.2vw, 2.1rem)', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.12 }}>
            Academic Calendar
          </h1>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 4 }}>
            SIT Tumakuru · Odd Semester 2026–27
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/characters/hero.webp" alt="" aria-hidden="true" className="subpage-hero-mascot" draggable={false} />
      </div>

      {/* Key Countdown Cards */}
      <div className="animate-fade-up" style={{ marginBottom: 28 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 12 }}>
          ⏳ Upcoming Key Dates
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {keyEvents.map(({ event, days }) => {
            const config = EVENT_TYPE_CONFIG[event.type];
            const { label, urgency } = formatCountdown(days);
            const isUrgent = urgency === 'critical' || urgency === 'warning';

            return (
              <div
                key={event.id}
                className="animate-fade-up"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '16px',
                  background: 'var(--bg-surface)',
                  border: `1px solid ${isUrgent ? config.color + '40' : 'var(--border)'}`,
                  borderRadius: 'var(--radius-md)',
                  boxShadow: isUrgent ? `0 4px 20px ${config.color}20` : 'none',
                }}
              >
                <div style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: config.bg,
                  border: `1px solid ${config.color}30`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  flexShrink: 0,
                }}>
                  {config.emoji}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {event.title}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 3 }}>
                    {formatCalendarDate(event.startDate, event.endDate)}
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{
                    fontSize: 18,
                    fontWeight: 900,
                    color: urgency === 'critical' ? '#EF4444' : urgency === 'warning' ? '#D97706' : config.color,
                    lineHeight: 1,
                  }}>
                    {label}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 3 }}>
                    {days >= 0 ? 'days left' : 'ongoing'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Month Navigator */}
      <div className="animate-fade-up" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
        padding: '12px 16px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
      }}>
        <button
          onClick={() => setSelectedMonth(ALL_MONTHS[Math.max(0, monthIdx - 1)])}
          disabled={monthIdx === 0}
          style={{
            background: 'none',
            border: 'none',
            cursor: monthIdx === 0 ? 'not-allowed' : 'pointer',
            color: monthIdx === 0 ? 'var(--text-tertiary)' : 'var(--text-primary)',
            padding: 4,
          }}
          aria-label="Previous month"
        >
          <ChevronLeft size={20} />
        </button>
        <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>
          <CalendarDays size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: 'middle' }} />
          {MONTH_LABELS[selectedMonth]}
        </div>
        <button
          onClick={() => setSelectedMonth(ALL_MONTHS[Math.min(ALL_MONTHS.length - 1, monthIdx + 1)])}
          disabled={monthIdx === ALL_MONTHS.length - 1}
          style={{
            background: 'none',
            border: 'none',
            cursor: monthIdx === ALL_MONTHS.length - 1 ? 'not-allowed' : 'pointer',
            color: monthIdx === ALL_MONTHS.length - 1 ? 'var(--text-tertiary)' : 'var(--text-primary)',
            padding: 4,
          }}
          aria-label="Next month"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Type filters */}
      <div className="animate-fade-up" style={{
        display: 'flex',
        gap: 6,
        overflowX: 'auto',
        scrollbarWidth: 'none',
        paddingBottom: 4,
        marginBottom: 20,
      }}>
        {TYPE_FILTERS.map(f => (
          <button
            key={f.id}
            onClick={() => setTypeFilter(f.id as EventType | 'all')}
            style={{
              padding: '7px 14px',
              borderRadius: 'var(--radius-pill)',
              border: `1.5px solid ${typeFilter === f.id ? 'var(--accent)' : 'var(--border)'}`,
              background: typeFilter === f.id ? 'var(--accent)' : 'var(--bg-surface)',
              color: typeFilter === f.id ? 'white' : 'var(--text-secondary)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease',
            }}
          >
            {f.emoji} {f.label}
          </button>
        ))}
      </div>

      {/* Events list */}
      {filteredEvents.length === 0 ? (
        <div className="animate-fade-up" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ fontSize: 40 }}>📅</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 12 }}>
            No events this month
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            Try a different filter or month
          </div>
        </div>
      ) : (
        <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filteredEvents.map(event => {
            const config = EVENT_TYPE_CONFIG[event.type];
            const days = daysUntil(event.startDate);
            const { label, urgency } = formatCountdown(days);

            return (
              <div
                key={event.id}
                className="animate-fade-up"
                style={{
                  background: 'var(--bg-surface)',
                  border: `1px solid ${event.isKeyDate ? config.color + '30' : 'var(--border)'}`,
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  display: 'flex',
                }}
              >
                {/* Left stripe */}
                <div style={{ width: 4, background: config.color, flexShrink: 0 }} />

                <div style={{ flex: 1, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <span style={{ fontSize: 14 }}>{config.emoji}</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                          {event.title}
                        </span>
                        {event.isKeyDate && (
                          <span style={{
                            padding: '1px 7px',
                            borderRadius: 'var(--radius-pill)',
                            background: config.color + '18',
                            color: config.color,
                            fontSize: 9,
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            flexShrink: 0,
                          }}>
                            KEY
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                        {formatCalendarDate(event.startDate, event.endDate)}
                      </div>
                      {event.description && (
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4, fontStyle: 'italic' }}>
                          {event.description}
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{
                        fontSize: 15,
                        fontWeight: 800,
                        color: urgency === 'critical' ? '#EF4444' : urgency === 'warning' ? '#D97706' : config.color,
                      }}>
                        {label}
                      </div>
                      <div style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 2 }}>
                        {config.label}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ height: 16 }} />
    </div>
  );
}
