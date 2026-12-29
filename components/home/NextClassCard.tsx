'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { MapPin, User2, Clock, ChevronRight } from 'lucide-react';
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
  const isOngoing = Boolean(currentClass);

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
        setSecondsLeft(Math.max(0, getSecondsUntilClass(displayClass)));
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [displayClass, isOngoing]);

  if (!displayClass) {
    return (
      <div
        className="calm-mascot-card"
        style={{
          padding: '14px 16px',
          borderRadius: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          textAlign: 'left',
          minHeight: 112,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            All clear
          </div>
          <div className="font-display" style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
            No more classes today
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
            Good window to revise notes, flashcards, or past papers.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/characters/calm.webp"
          alt="Calm mascot"
          draggable={false}
          style={{ width: 78, height: 78, objectFit: 'contain', flexShrink: 0 }}
        />
      </div>
    );
  }

  const subject = SUBJECTS[displayClass.subjectId];
  const overrides = data.settings.subjectOverrides?.[displayClass.subjectId];
  const displayName = overrides?.shortName ?? subject.name;
  const displayFaculty = overrides?.faculty ?? (displayClass.faculty ?? subject.faculty);
  const displayRoom = overrides?.room ?? (displayClass.room ?? subject.room);

  const hours = Math.floor(secondsLeft / 3600);
  const mins = Math.floor((secondsLeft % 3600) / 60);
  const secs = secondsLeft % 60;

  const countdownText = isOngoing
    ? `${hours > 0 ? hours + 'h ' : ''}${mins}m ${String(secs).padStart(2, '0')}s left`
    : secondsLeft < 3600
    ? `${mins}m ${String(secs).padStart(2, '0')}s`
    : secondsLeft < 86400
    ? `${hours}h ${mins}m`
    : `Tomorrow ${formatTime12(displayClass.startTime)}`;

  const barPct = isOngoing
    ? progress
    : Math.max(4, Math.min(100, 100 - (secondsLeft / 3600) * 100));

  return (
    <Link
      href="/schedule"
      prefetch={false}
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderRadius: 20,
        padding: '14px 16px',
        minHeight: 158,
        maxHeight: 196,
        textDecoration: 'none',
        position: 'relative',
        overflow: 'hidden',
        background: `linear-gradient(142deg, #1E4ED8 0%, #1D5CE5 58%, ${subject.colorHex}DD 100%)`,
        color: '#FFFFFF',
        border: '1px solid rgba(255,255,255,0.18)',
        boxShadow: '0 8px 22px rgba(20, 48, 120, 0.18)',
      }}
    >
      {/* Top row: status label + countdown */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            color: '#FDE047',
          }}
        >
          {isOngoing ? 'Ongoing Class' : 'Next Class'} · {displayClass.type}
        </span>
        <span
          className="font-display tabular-nums"
          style={{
            fontSize: 15,
            fontWeight: 700,
            color: '#FFFFFF',
            background: 'rgba(255,255,255,0.18)',
            padding: '3px 10px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
          }}
        >
          {countdownText}
        </span>
      </div>

      {/* Subject name & code */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, margin: '8px 0' }}>
        <div style={{ minWidth: 0 }}>
          <div
            className="font-display"
            style={{
              fontSize: 'clamp(1.08rem, 4.2vw, 1.32rem)',
              fontWeight: 700,
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {displayName}
          </div>
          <div
            className="font-mono-num"
            style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.82)', marginTop: 2 }}
          >
            {subject.code}
          </div>
        </div>
        <ChevronRight size={18} style={{ color: 'rgba(255,255,255,0.8)', flexShrink: 0 }} />
      </div>

      {/* Unboxed inline metadata row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '4px 12px',
          fontSize: 12,
          color: 'rgba(255,255,255,0.92)',
          marginBottom: 10,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Clock size={12} /> {formatTimeRange(displayClass.startTime, displayClass.endTime)}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <MapPin size={12} /> {displayRoom}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
          <User2 size={12} /> {displayFaculty}
        </span>
      </div>

      {/* Slim progress track */}
      <div style={{ height: 5, background: 'rgba(255,255,255,0.24)', borderRadius: 999, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${barPct}%`,
            background: '#FDE047',
            borderRadius: 999,
            transition: 'width 0.5s ease',
          }}
        />
      </div>
    </Link>
  );
}
