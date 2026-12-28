'use client';
import { useState, useEffect } from 'react';
import { MapPin, User2, Clock, Sparkles, Bell } from 'lucide-react';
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
      <div className="calm-mascot-card animate-fade-up">
        <div
          style={{
            position: 'relative',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            marginBottom: 10,
          }}
        >
          <span
            className="floating-chip"
            style={{ top: 8, left: '12%', fontSize: 11, color: '#1D4ED8' }}
          >
            All clear
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/characters/calm.webp"
            alt="Calm companion"
            draggable={false}
            style={{
              width: 158,
              height: 'auto',
              objectFit: 'contain',
              filter: 'drop-shadow(0 16px 22px rgba(29, 92, 229, 0.22))',
              animation: 'float-gentle 4.2s ease-in-out infinite',
            }}
          />
          <span
            className="floating-chip"
            style={{ bottom: 10, right: '10%', fontSize: 11, color: '#059669' }}
          >
            Rest mode
          </span>
        </div>
        <div className="font-display" style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
          No more classes today
        </div>
        <div style={{ marginTop: 6, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          A calmer window to revise saved papers, stretch, or plan tomorrow.
        </div>
      </div>
    );
  }

  const subject = SUBJECTS[displayClass.subjectId];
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

  const urgency = !isOngoing && secondsLeft < 1800;

  return (
    <div
      className={`animate-fade-up ${urgency ? 'animate-pulse-glow' : ''}`}
      style={{
        borderRadius: 30,
        overflow: 'hidden',
        position: 'relative',
        boxShadow: '0 18px 40px rgba(20, 48, 120, 0.22)',
      }}
    >
      {/* Rich glossy cobalt/subject blended backdrop */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at 86% 24%, rgba(255,255,255,0.22), transparent 44%), linear-gradient(142deg, #2768F5 0%, #1D5CE5 48%, ${subject.colorHex}DD 100%)`,
        }}
      />

      {/* Concentric subtle rings */}
      <div
        style={{
          position: 'absolute',
          width: 240,
          height: 240,
          borderRadius: '50%',
          border: '1.5px solid rgba(255,255,255,0.14)',
          right: -60,
          top: -70,
          boxShadow: '0 0 0 42px rgba(255,255,255,0.03), 0 0 0 43px rgba(255,255,255,0.08)',
          pointerEvents: 'none',
        }}
      />

      <div style={{ position: 'relative', padding: '24px 22px 22px' }}>
        {/* Label row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(255,255,255,0.94)',
              color: isOngoing ? '#059669' : '#1D4ED8',
              padding: '5px 12px',
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: '0.03em',
            }}
          >
            {isOngoing ? (
              <>
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: '#10B981',
                    boxShadow: '0 0 0 3px rgba(16,185,129,0.25)',
                  }}
                />
                Live Now
              </>
            ) : (
              <>
                <Sparkles size={12} /> Next Class
              </>
            )}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                background: 'rgba(255,255,255,0.22)',
                color: 'white',
                padding: '4px 11px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              {displayClass.type}
            </span>
            {typeof window !== 'undefined' && 'Notification' in window && (
              <span
                style={{
                  background:
                    Notification.permission === 'granted'
                      ? 'rgba(250,204,21,0.3)'
                      : 'rgba(255,255,255,0.16)',
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bell
                  size={14}
                  color={
                    Notification.permission === 'granted'
                      ? '#FDE047'
                      : 'rgba(255,255,255,0.85)'
                  }
                />
              </span>
            )}
          </div>
        </div>

        {/* Subject title + right peek icon */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 16 }}>
          <div style={{ minWidth: 0 }}>
            <div
              className="font-display"
              style={{
                fontSize: 'clamp(1.3rem, 2.8vw, 1.65rem)',
                fontWeight: 700,
                color: 'white',
                lineHeight: 1.18,
                letterSpacing: '-0.02em',
              }}
            >
              {displayName}
            </div>
            <div
              className="font-mono-num"
              style={{
                fontSize: 12,
                color: 'rgba(255,255,255,0.8)',
                marginTop: 4,
              }}
            >
              {subject.code}
            </div>
          </div>

          <span
            style={{
              width: 58,
              height: 58,
              borderRadius: 20,
              background: 'rgba(255,255,255,0.22)',
              border: '1.5px solid rgba(255,255,255,0.34)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 28,
              flexShrink: 0,
              backdropFilter: 'blur(8px)',
            }}
          >
            {subject.icon}
          </span>
        </div>

        {/* Info chips */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 10px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.16)',
              color: 'white',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <Clock size={12} />
            {formatTimeRange(displayClass.startTime, displayClass.endTime)}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 10px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.16)',
              color: 'white',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <MapPin size={12} />
            {displayRoom}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 10px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.16)',
              color: 'white',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <User2 size={12} />
            {displayFaculty}
          </span>
        </div>

        {/* Progress track */}
        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              height: 8,
              background: 'rgba(255,255,255,0.24)',
              borderRadius: 999,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${isOngoing ? progress : Math.max(4, 100 - (secondsLeft / (60 * 60)) * 100)}%`,
                background: 'linear-gradient(90deg, #FEF08A, #FFFFFF)',
                borderRadius: 999,
                transition: 'width 0.5s ease',
              }}
            />
          </div>
        </div>

        {/* Countdown */}
        <div
          className="font-display"
          style={{
            fontSize: urgency ? 22 : 19,
            fontWeight: 700,
            color: 'white',
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '-0.01em',
          }}
        >
          {countdownText}
        </div>
      </div>
    </div>
  );
}
