'use client';
import { useMemo } from 'react';
import { MapPin, User2, Coffee, CheckCircle2, Utensils } from 'lucide-react';
import { TimetableEntry, SUBJECTS } from '@/lib/timetable-data';
import { formatTimeRange, timeToMinutes, getCurrentTimeMinutes } from '@/lib/time-utils';
import { useApp } from '@/lib/app-context';

interface TodayTimelineProps {
  classes: TimetableEntry[];
  currentClass: TimetableEntry | null;
}

interface TimelineItem {
  type: 'class' | 'break' | 'lunch';
  entry?: TimetableEntry;
  label?: string;
  time?: string;
  key: string;
}

export function TodayTimeline({ classes, currentClass }: TodayTimelineProps) {
  const { data } = useApp();
  const items = useMemo<TimelineItem[]>(() => {
    const result: TimelineItem[] = [];
    for (let i = 0; i < classes.length; i++) {
      const cls = classes[i];
      const prev = classes[i - 1];

      // Check for lunch break (between 12:30 and 14:00)
      if (prev && timeToMinutes(prev.endTime) <= timeToMinutes('12:30') && timeToMinutes(cls.startTime) >= timeToMinutes('14:00')) {
        result.push({ type: 'lunch', label: 'Lunch Break', time: '12:30 – 2:00 PM', key: 'lunch' });
      }
      // Morning break (10:00 – 10:30)
      if (prev && timeToMinutes(prev.endTime) === timeToMinutes('10:00') && timeToMinutes(cls.startTime) === timeToMinutes('10:30')) {
        result.push({ type: 'break', label: 'Short Break', time: '10:00 – 10:30 AM', key: 'break-morning' });
      }

      result.push({ type: 'class', entry: cls, key: cls.id });
    }
    return result;
  }, [classes]);

  const now = getCurrentTimeMinutes();

  if (items.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '32px 16px' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>🌤️</div>
        <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>No classes today</div>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 6 }}>Enjoy your free day!</div>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative' }}>
      {/* Vertical line */}
      <div style={{
        position: 'absolute',
        left: 52,
        top: 8,
        bottom: 8,
        width: 2,
        background: 'var(--border)',
        borderRadius: 1,
      }} />

      <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.map((item) => {
          if (item.type === 'lunch' || item.type === 'break') {
            const isLunch = item.type === 'lunch';
            return (
              <div key={item.key} className="animate-fade-up" style={{ display: 'flex', alignItems: 'center', gap: 16, paddingLeft: 0 }}>
                {/* Time column */}
                <div style={{ width: 38, textAlign: 'right', fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 500, flexShrink: 0 }} />
                {/* Dot */}
                <div style={{
                  width: 18, height: 18, borderRadius: '50%',
                  background: 'var(--bg-base)', border: '2px dashed var(--border-strong)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, zIndex: 1,
                }}>
                  {isLunch
                    ? <Utensils size={8} color="var(--text-tertiary)" />
                    : <Coffee size={9} color="var(--text-tertiary)" />}
                </div>
                {/* Label */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  fontSize: 12, color: 'var(--text-tertiary)', fontStyle: 'italic',
                }}>
                  <span style={{ fontSize: 14 }}>{isLunch ? '🍱' : '☕'}</span>
                  {item.label} · {item.time}
                </div>
              </div>
            );
          }

          if (!item.entry) return null;
          const entry = item.entry;
          const subject = SUBJECTS[entry.subjectId];
          // Apply local overrides
          const overrides = data.settings.subjectOverrides?.[entry.subjectId];
          const displayShortName = overrides?.shortName ?? subject.shortName;
          const displayRoom = overrides?.room ?? (entry.room ?? subject.room);
          const displayFaculty = overrides?.faculty ?? (entry.faculty ?? subject.faculty);
          const startMin = timeToMinutes(entry.startTime);
          const endMin = timeToMinutes(entry.endTime);
          const isPast = now > endMin;
          const isActive = entry.id === currentClass?.id;

          return (
            <div key={item.key} className="animate-fade-up" style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
              {/* Time */}
              <div className="font-mono-num" style={{
                width: 44,
                textAlign: 'right',
                fontSize: 11,
                fontWeight: 700,
                color: isActive ? subject.colorHex : isPast ? 'var(--text-tertiary)' : 'var(--text-secondary)',
                paddingTop: 14,
                flexShrink: 0,
              }}>
                {entry.startTime.replace(/^0/, '')}
              </div>

              {/* Dot */}
              <div style={{
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: isActive ? subject.colorHex : isPast ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                border: `2px solid ${isActive ? subject.colorHex : isPast ? 'var(--border)' : subject.colorHex}`,
                marginTop: 14,
                flexShrink: 0,
                zIndex: 1,
                boxShadow: isActive ? `0 0 0 4px ${subject.colorHex}30` : 'none',
                transition: 'all 0.3s ease',
              }} />

              {/* Card */}
              <div style={{
                flex: 1,
                background: isActive
                  ? `linear-gradient(135deg, ${subject.colorHex}18, ${subject.colorHex}08)`
                  : 'var(--bg-surface)',
                border: `1px solid ${isActive ? subject.colorHex + '40' : 'var(--border)'}`,
                borderRadius: 'var(--radius-md)',
                padding: '12px 14px',
                opacity: isPast ? 0.55 : 1,
                transition: 'all 0.3s ease',
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 15 }}>{subject.icon}</span>
                      <span style={{
                        fontSize: 14, fontWeight: 700,
                        color: isPast ? 'var(--text-secondary)' : 'var(--text-primary)',
                      }}>
                        {displayShortName}
                      </span>
                      {/* Type badge */}
                      {entry.type !== 'Lecture' && (
                        <span style={{
                          fontSize: 10,
                          fontWeight: 600,
                          padding: '2px 7px',
                          borderRadius: 'var(--radius-pill)',
                          background: subject.colorHex + '20',
                          color: subject.colorHex,
                        }}>
                          {entry.type === 'Study Hour' ? 'SH' : entry.type}
                        </span>
                      )}
                    </div>
                    <div style={{ marginTop: 4, display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 3 }}>
                        <MapPin size={10} /> {displayRoom}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 3 }}>
                        <User2 size={10} /> {displayFaculty.split(' ')[0]} {displayFaculty.split(' ').slice(-1)[0]}
                      </span>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    {isPast ? (
                      <CheckCircle2 size={18} color="#22C55E" />
                    ) : isActive ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: subject.colorHex, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Ongoing</span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Active progress bar */}
                {isActive && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ height: 3, background: subject.colorHex + '25', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{
                        height: '100%',
                        width: `${Math.round(((now - startMin) / (endMin - startMin)) * 100)}%`,
                        background: subject.colorHex,
                        borderRadius: 2,
                        transition: 'width 30s linear',
                      }} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
