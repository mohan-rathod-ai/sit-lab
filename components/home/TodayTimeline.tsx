'use client';

import { useMemo } from 'react';
import { MapPin, User2, Coffee, CheckCircle2, Utensils } from 'lucide-react';
import { TimetableEntry, SUBJECTS } from '@/lib/timetable-data';
import { timeToMinutes, getCurrentTimeMinutes } from '@/lib/time-utils';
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

      if (
        prev &&
        timeToMinutes(prev.endTime) <= timeToMinutes('12:30') &&
        timeToMinutes(cls.startTime) >= timeToMinutes('14:00')
      ) {
        result.push({ type: 'lunch', label: 'Lunch Break', time: '12:30 – 2:00 PM', key: 'lunch' });
      }
      if (
        prev &&
        timeToMinutes(prev.endTime) === timeToMinutes('10:00') &&
        timeToMinutes(cls.startTime) === timeToMinutes('10:30')
      ) {
        result.push({ type: 'break', label: 'Short Break', time: '10:00 – 10:30 AM', key: 'break-morning' });
      }

      result.push({ type: 'class', entry: cls, key: cls.id });
    }
    return result;
  }, [classes]);

  const now = getCurrentTimeMinutes();

  if (items.length === 0) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '18px 14px',
          borderRadius: 16,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>No classes today</div>
        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>Enjoy your free day</div>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative' }}>
      <div
        style={{
          position: 'absolute',
          left: 49,
          top: 10,
          bottom: 10,
          width: 1.5,
          background: 'var(--border-strong)',
        }}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.map((item) => {
          if (item.type === 'lunch' || item.type === 'break') {
            const isLunch = item.type === 'lunch';
            return (
              <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 40, flexShrink: 0 }} />
                <div
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    background: 'var(--bg-base)',
                    border: '1.5px dashed var(--border-strong)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    zIndex: 1,
                  }}
                >
                  {isLunch ? (
                    <Utensils size={9} color="var(--text-tertiary)" />
                  ) : (
                    <Coffee size={9} color="var(--text-tertiary)" />
                  )}
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                  {item.label} · {item.time}
                </span>
              </div>
            );
          }

          if (!item.entry) return null;
          const entry = item.entry;
          const subject = SUBJECTS[entry.subjectId];
          const overrides = data.settings.subjectOverrides?.[entry.subjectId];
          const displayShortName = overrides?.shortName ?? subject.shortName;
          const displayRoom = overrides?.room ?? (entry.room ?? subject.room);
          const displayFaculty = overrides?.faculty ?? (entry.faculty ?? subject.faculty);
          const startMin = timeToMinutes(entry.startTime);
          const endMin = timeToMinutes(entry.endTime);
          const isPast = now > endMin;
          const isActive = entry.id === currentClass?.id;

          return (
            <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                className="font-mono-num tabular-nums"
                style={{
                  width: 40,
                  textAlign: 'right',
                  fontSize: 11,
                  fontWeight: 700,
                  color: isActive ? 'var(--accent)' : isPast ? 'var(--text-tertiary)' : 'var(--text-secondary)',
                  flexShrink: 0,
                }}
              >
                {entry.startTime.replace(/^0/, '')}
              </div>

              <div
                style={{
                  width: 12,
                  height: 12,
                  marginLeft: 3,
                  marginRight: 3,
                  borderRadius: '50%',
                  background: isActive ? subject.colorHex : isPast ? 'var(--border-strong)' : 'var(--bg-surface)',
                  border: `2px solid ${isActive ? subject.colorHex : isPast ? 'var(--border-strong)' : subject.colorHex}`,
                  flexShrink: 0,
                  zIndex: 1,
                }}
              />

              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: isActive ? 'var(--accent-light)' : 'var(--bg-surface)',
                  border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: 14,
                  padding: '9px 12px',
                  opacity: isPast ? 0.58 : 1,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 13.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      <span>{displayShortName}</span>
                      {entry.type !== 'Lecture' && (
                        <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--accent)' }}>
                          · {entry.type === 'Study Hour' ? 'SH' : entry.type}
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 11,
                        color: 'var(--text-tertiary)',
                        marginTop: 2,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <MapPin size={10} /> {displayRoom}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <User2 size={10} /> {displayFaculty.split(' ').slice(-1)[0]}
                      </span>
                    </div>
                  </div>

                  {isPast ? (
                    <CheckCircle2 size={16} color="#10B981" style={{ flexShrink: 0 }} />
                  ) : isActive ? (
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', flexShrink: 0 }}>
                      Now
                    </span>
                  ) : null}
                </div>

                {isActive && (
                  <div style={{ marginTop: 6, height: 3, background: 'rgba(var(--accent-rgb),0.18)', borderRadius: 2, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.min(100, Math.max(0, Math.round(((now - startMin) / (endMin - startMin)) * 100)))}%`,
                        background: 'var(--accent)',
                        borderRadius: 2,
                      }}
                    />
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
