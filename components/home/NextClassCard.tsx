'use client';
import { useState, useEffect } from 'react';
import { MapPin, User2, ChevronRight, Clock, Sparkles, Bell } from 'lucide-react';
import { TimetableEntry, SUBJECTS } from '@/lib/timetable-data';
import { formatTime12, getSecondsUntilClass, getClassProgress, formatTimeRange } from '@/lib/time-utils';
import { useApp } from '@/lib/app-context';

interface NextClassCardProps {
  nextClass: TimetableEntry | null;
  currentClass: TimetableEntry | null;
}

export function NextClassCard({ nextClass, currentClass }: NextClassCardProps) {
  const { data } = useApp();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [progress, setProgress] = useState(0);

  const displayClass = currentClass ?? nextClass;
  const isOngoing = !!currentClass;

  useEffect(() => {
    if (!displayClass) return;

    const tick = () => {
      if (isOngoing) {
        setProgress(getClassProgress(displayClass));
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
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Decorative background orbs */}
        <div style={{ position: 'absolute', top: -20, right: -20, width: 120, height: 120, borderRadius: '50%', background: 'rgba(var(--accent-rgb),0.05)' }} />
        <div style={{ position: 'absolute', bottom: -10, left: -10, width: 80, height: 80, borderRadius: '50%', background: 'rgba(168,85,247,0.05)' }} />
        <div className="sticker-xl sticker-float" style={{ display: 'block', marginBottom: 16 }}>🌤️</div>
        <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
          No more classes today
        </div>
        <div style={{ marginTop: 8, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Perfect time to focus on your goals ✨
        </div>
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center', gap: 10, fontSize: 22 }}>
          {['📚', '☕', '🎵', '🏃', '😌'].map((s, i) => (
            <span key={i} style={{ animation: `float-gentle ${2 + i * 0.3}s ${i * 0.15}s ease-in-out infinite` }}>{s}</span>
          ))}
        </div>
      </div>
    );
  }

  const subject = SUBJECTS[displayClass.subjectId];
  // Apply local overrides if any
  const overrides = data.settings.subjectOverrides?.[displayClass.subjectId];
  const displayName = overrides?.shortName ?? (subject.shortName !== subject.name ? subject.name : subject.shortName);
  const displayFaculty = overrides?.faculty ?? (displayClass.faculty ?? subject.faculty);
  const displayRoom = overrides?.room ?? (displayClass.room ?? subject.room);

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

      {/* Animated shimmer overlay */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.06) 50%, transparent 60%)',
        backgroundSize: '200% 100%',
        animation: 'gradient-shift 3s ease infinite',
      }} />

      {/* Decorative orbs */}
      <div style={{
        position: 'absolute', top: -40, right: -40,
        width: 180, height: 180, borderRadius: '50%',
        background: 'rgba(255,255,255,0.10)',
      }} />
      <div style={{
        position: 'absolute', bottom: -20, left: -20,
        width: 110, height: 110, borderRadius: '50%',
        background: 'rgba(255,255,255,0.06)',
      }} />

      {/* Content */}
      <div style={{ position: 'relative', padding: '28px 24px 24px' }}>
        {/* Label row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'rgba(255,255,255,0.22)', color: 'white',
            padding: '4px 12px', borderRadius: 'var(--radius-pill)',
            fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
          }}>
            {isOngoing ? (
              <>
                <span style={{
                  width: 7, height: 7, borderRadius: '50%',
                  background: '#4ADE80', boxShadow: '0 0 6px #4ADE80',
                  animation: 'pulse-glow 1.5s infinite',
                }} />
                Live Now
              </>
            ) : (
              <><Sparkles size={11} /> Next Class</>
            )}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              background: 'rgba(255,255,255,0.22)', color: 'white',
              padding: '4px 10px', borderRadius: 'var(--radius-pill)',
              fontSize: 11, fontWeight: 600,
            }}>
              {displayClass.type}
            </span>
            {/* Notification bell status */}
            {typeof window !== 'undefined' && 'Notification' in window && (
              <span style={{
                background: Notification.permission === 'granted' ? 'rgba(74,222,128,0.25)' : 'rgba(255,255,255,0.15)',
                width: 28, height: 28, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Bell size={13} color={Notification.permission === 'granted' ? '#4ADE80' : 'rgba(255,255,255,0.7)'} />
              </span>
            )}
          </div>
        </div>

        {/* Subject icon + name with big sticker */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 20 }}>
          <span
            className="sticker-lg sticker-bounce"
            style={{ lineHeight: 1, flexShrink: 0 }}
          >
            {subject.icon}
          </span>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'white', lineHeight: 1.2, letterSpacing: '-0.02em' }}>
              {displayName}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)', marginTop: 4, fontFamily: 'monospace', letterSpacing: '0.04em' }}>
              {subject.code}
            </div>
          </div>
        </div>

        {/* Info row */}
        <div style={{ display: 'flex', gap: 20, marginBottom: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
            <Clock size={13} />
            {formatTimeRange(displayClass.startTime, displayClass.endTime)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
            <MapPin size={13} />
            {displayRoom}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
            <User2 size={13} />
            {displayFaculty}
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ marginBottom: 14 }}>
          <div style={{
            height: 6,
            background: 'rgba(255,255,255,0.22)',
            borderRadius: 'var(--radius-pill)',
            overflow: 'hidden',
          }}>
            <div style={{
              height: '100%',
              width: `${isOngoing ? progress : Math.max(2, 100 - (secondsLeft / (60 * 60)) * 100)}%`,
              background: 'linear-gradient(90deg, rgba(255,255,255,0.95), rgba(255,255,255,0.7))',
              borderRadius: 'var(--radius-pill)',
              transition: 'width 0.5s ease',
              boxShadow: '0 0 8px rgba(255,255,255,0.4)',
            }} />
          </div>
        </div>

        {/* Countdown */}
        <div style={{
          fontSize: urgency ? 22 : 18,
          fontWeight: 800,
          color: 'white',
          fontVariantNumeric: 'tabular-nums',
          letterSpacing: '-0.02em',
          animation: urgency ? 'countdown-tick 1s ease-in-out infinite' : 'none',
        }}>
          {urgency && '⚡ '}{countdownText}
        </div>
      </div>
    </div>
  );
}
