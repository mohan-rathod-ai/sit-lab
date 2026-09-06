'use client';
import { useState, useEffect } from 'react';
import { MapPin, User2, ChevronRight, Clock, Sparkles } from 'lucide-react';
import { TimetableEntry, SUBJECTS } from '@/lib/timetable-data';
import { formatTime12, getSecondsUntilClass, getClassProgress, formatTimeRange } from '@/lib/time-utils';

interface NextClassCardProps {
  nextClass: TimetableEntry | null;
  currentClass: TimetableEntry | null;
}

export function NextClassCard({ nextClass, currentClass }: NextClassCardProps) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [progress, setProgress] = useState(0);

  const displayClass = currentClass ?? nextClass;
  const isOngoing = !!currentClass;

  useEffect(() => {
    if (!displayClass) return;

    const tick = () => {
      if (isOngoing) {
        setProgress(getClassProgress(displayClass));
        // seconds until end
        const [eh, em] = displayClass.endTime.split(':').map(Number);
        const now = new Date();
        const endSec = eh * 3600 + em * 60;
        const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
        setSecondsLeft(Math.max(0, endSec - nowSec));
      } else {
        const secs = getSecondsUntilClass(displayClass);
        setSecondsLeft(Math.max(0, secs));
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [displayClass, isOngoing]);

  if (!displayClass) {
    return (
      <div className="card-elevated animate-fade-up" style={{
        background: 'linear-gradient(135deg, var(--bg-elevated), var(--bg-surface))',
        textAlign: 'center',
        padding: '40px 24px',
      }}>
        <div style={{ fontSize: 48 }}>🌤️</div>
        <div style={{ marginTop: 16, fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
          No more classes today
        </div>
        <div style={{ marginTop: 8, fontSize: 14, color: 'var(--text-secondary)' }}>
          Perfect time to focus on your goals
        </div>
      </div>
    );
  }

  const subject = SUBJECTS[displayClass.subjectId];
  const hours = Math.floor(secondsLeft / 3600);
  const mins = Math.floor((secondsLeft % 3600) / 60);
  const secs = secondsLeft % 60;

  const countdownText = isOngoing
    ? `${hours > 0 ? hours + 'h ' : ''}${mins}m ${String(secs).padStart(2, '0')}s left`
    : secondsLeft < 3600
      ? `Starts in ${mins}m ${String(secs).padStart(2, '0')}s`
      : secondsLeft < 86400
        ? `Starts in ${hours}h ${mins}m`
        : `Tomorrow at ${formatTime12(displayClass.startTime)}`;

  const urgency = !isOngoing && secondsLeft < 1800; // < 30 min

  return (
    <div
      className={`animate-fade-up ${urgency ? 'animate-pulse-glow' : ''}`}
      style={{
        borderRadius: 'var(--radius-xl)',
        overflow: 'hidden',
        position: 'relative',
        boxShadow: `var(--shadow-lg)`,
      }}
    >
      {/* Gradient background using subject color */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: `linear-gradient(145deg, ${subject.colorHex}E0, ${subject.colorHex}A0)`,
      }} />

      {/* Decorative orb */}
      <div style={{
        position: 'absolute',
        top: -40,
        right: -40,
        width: 160,
        height: 160,
        borderRadius: '50%',
        background: 'rgba(255,255,255,0.12)',
      }} />
      <div style={{
        position: 'absolute',
        bottom: -20,
        left: -20,
        width: 100,
        height: 100,
        borderRadius: '50%',
        background: 'rgba(255,255,255,0.08)',
      }} />

      {/* Content */}
      <div style={{ position: 'relative', padding: '28px 24px 24px' }}>
        {/* Label row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'rgba(255,255,255,0.22)',
            color: 'white',
            padding: '4px 12px',
            borderRadius: 'var(--radius-pill)',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
          }}>
            {isOngoing ? (
              <>
                <span style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: '#4ADE80',
                  boxShadow: '0 0 6px #4ADE80',
                  animation: 'pulse-glow 1.5s infinite',
                }} />
                Live Now
              </>
            ) : (
              <>
                <Sparkles size={11} />
                Next Class
              </>
            )}
          </span>
          <span style={{
            background: 'rgba(255,255,255,0.22)',
            color: 'white',
            padding: '4px 10px',
            borderRadius: 'var(--radius-pill)',
            fontSize: 11,
            fontWeight: 600,
          }}>
            {displayClass.type}
          </span>
        </div>

        {/* Subject icon + name */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 20 }}>
          <span style={{ fontSize: 36, lineHeight: 1 }}>{subject.icon}</span>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'white', lineHeight: 1.2, letterSpacing: '-0.02em' }}>
              {subject.shortName !== subject.name ? subject.name : subject.shortName}
            </div>
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 4 }}>
              {subject.code}
            </div>
          </div>
        </div>

        {/* Info row */}
        <div style={{ display: 'flex', gap: 20, marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
            <Clock size={13} />
            {formatTimeRange(displayClass.startTime, displayClass.endTime)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
            <MapPin size={13} />
            {displayClass.room ?? subject.room}
          </div>
        </div>

        {/* Faculty */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 20, color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
          <User2 size={13} />
          {displayClass.faculty ?? subject.faculty}
        </div>

        {/* Progress bar */}
        <div style={{ marginBottom: 12 }}>
          <div style={{
            height: 5,
            background: 'rgba(255,255,255,0.25)',
            borderRadius: 'var(--radius-pill)',
            overflow: 'hidden',
          }}>
            <div style={{
              height: '100%',
              width: `${isOngoing ? progress : Math.max(2, 100 - (secondsLeft / (60 * 60)) * 100)}%`,
              background: 'rgba(255,255,255,0.9)',
              borderRadius: 'var(--radius-pill)',
              transition: 'width 0.5s ease',
            }} />
          </div>
        </div>

        {/* Countdown */}
        <div style={{
          fontSize: urgency ? 20 : 17,
          fontWeight: 700,
          color: 'white',
          fontVariantNumeric: 'tabular-nums',
          letterSpacing: '-0.01em',
        }}>
          {countdownText}
        </div>
      </div>
    </div>
  );
}
