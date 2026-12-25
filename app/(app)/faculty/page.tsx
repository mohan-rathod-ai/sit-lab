'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Clock,
  MapPin,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  FACULTY_PROFILES,
  SUBJECT_RECORDS,
  type FacultyProfile,
} from '@/lib/faculty-data';
import {
  getCurrentFacultyStatus,
  searchFaculty,
  STATUS_CONFIG,
  type SlotType,
  type SearchResult,
} from '@/lib/faculty-engine';
import { formatTime12 } from '@/lib/time-utils';

// Curated editorial accent tints for faculty monogram avatars
const AVATAR_THEMES = [
  { bg: 'linear-gradient(145deg, #0C110E 0%, #163022 100%)', fg: '#C8FF3E' },
  { bg: 'linear-gradient(145deg, #1677FF 0%, #0A4AC2 100%)', fg: '#FFFFFF' },
  { bg: 'linear-gradient(145deg, #0DA352 0%, #066C36 100%)', fg: '#FFFFFF' },
  { bg: 'linear-gradient(145deg, #5B21B6 0%, #3B0764 100%)', fg: '#FDE047' },
  { bg: 'linear-gradient(145deg, #0E7490 0%, #155E75 100%)', fg: '#FFFFFF' },
  { bg: 'linear-gradient(145deg, #C2410C 0%, #9A3412 100%)', fg: '#FFFFFF' },
];

function getFacultyInitials(name: string): string {
  const cleaned = name.replace(/\b(dr|prof|mr|mrs|ms)\.?\s+/gi, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: SlotType }) {
  const cfg = STATUS_CONFIG[status];
  const isFree = status === 'FREE';
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 10px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: '0.02em',
        background: `${cfg.color}18`,
        color: cfg.color,
        border: `1px solid ${cfg.color}38`,
        flexShrink: 0,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: '50%',
          background: cfg.color,
          boxShadow: isFree ? `0 0 0 3px ${cfg.color}30` : 'none',
          flexShrink: 0,
        }}
      />
      <span>{cfg.label}</span>
    </span>
  );
}

// ─── Modern Faculty Grid Card ─────────────────────────────────────────────────

function FacultyGridCard({
  faculty,
  result,
  index,
}: {
  faculty: FacultyProfile;
  result: ReturnType<typeof getCurrentFacultyStatus> | null;
  index: number;
}) {
  const subjects = useMemo(
    () => SUBJECT_RECORDS.filter(s => s.facultyId === faculty.id),
    [faculty.id]
  );

  const theme = AVATAR_THEMES[index % AVATAR_THEMES.length];
  const initials = getFacultyInitials(faculty.name);
  const statusColor = result ? STATUS_CONFIG[result.currentStatus].color : 'var(--border)';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.035, 0.28) }}
      style={{ height: '100%' }}
    >
      <Link
        href={`/faculty/${faculty.id}`}
        prefetch={false}
        style={{ textDecoration: 'none', display: 'block', height: '100%' }}
      >
        <article className="faculty-card">
          {/* Top hairline status accent bar */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 3,
              background: statusColor,
              opacity: 0.9,
            }}
          />

          {/* Top row: Avatar + Status pill */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 10,
              marginTop: 2,
            }}
          >
            <div
              style={{
                width: 50,
                height: 50,
                borderRadius: 15,
                background: theme.bg,
                color: theme.fg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-display)',
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                flexShrink: 0,
                boxShadow: '0 8px 18px rgba(0,0,0,0.14)',
              }}
            >
              {initials}
            </div>

            {result ? (
              <StatusBadge status={result.currentStatus} />
            ) : (
              <span
                className="skeleton"
                style={{ width: 72, height: 24, borderRadius: 999 }}
              />
            )}
          </div>

          {/* Identity */}
          <div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: 'var(--text-primary)',
                lineHeight: 1.25,
              }}
            >
              {faculty.name}
            </h2>
            <p
              style={{
                fontSize: 12,
                color: 'var(--text-tertiary)',
                marginTop: 3,
                fontWeight: 500,
              }}
            >
              {faculty.department}
            </p>
          </div>

          {/* Live Slot Info Box */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-base)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              minHeight: 54,
              justifyContent: 'center',
            }}
          >
            {result?.currentStatus === 'FREE' && result.currentPeriod ? (
              <>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Clock size={12} style={{ color: STATUS_CONFIG.FREE.color, flexShrink: 0 }} />
                  <span>Free until {formatTime12(result.currentPeriod.endTime)}</span>
                </div>
                {result.nextClass && (
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                    Next: {result.nextClass.subjectName ?? result.nextClass.label} ·{' '}
                    {formatTime12(result.nextClass.startTime)}
                  </div>
                )}
              </>
            ) : (result?.currentStatus === 'CLASS' || result?.currentStatus === 'LAB') &&
              result.currentPeriod ? (
              <>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {result.currentPeriod.subjectName ?? result.currentPeriod.label}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-tertiary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={11} />
                    Until {formatTime12(result.currentPeriod.endTime)}
                  </span>
                  {result.currentPeriod.room && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <MapPin size={11} />
                      {result.currentPeriod.room}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 500 }}>
                {result?.statusLabel ?? 'Checking scheduled status…'}
              </div>
            )}
          </div>

          {/* Subjects */}
          {subjects.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {subjects.slice(0, 3).map(s => (
                <span
                  key={s.id}
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '3px 8px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    color: 'var(--text-secondary)',
                  }}
                >
                  {s.shortName}
                </span>
              ))}
              {subjects.length > 3 && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--text-tertiary)',
                    padding: '3px 4px',
                  }}
                >
                  +{subjects.length - 3}
                </span>
              )}
            </div>
          )}

          {/* Footer CTA */}
          <div
            style={{
              marginTop: 'auto',
              paddingTop: 10,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-display)',
              }}
            >
              View Schedule
            </span>
            <span className="faculty-card-arrow" aria-hidden="true">
              <ArrowUpRight size={15} strokeWidth={2.4} />
            </span>
          </div>
        </article>
      </Link>
    </motion.div>
  );
}

// ─── Status Filter Pill ───────────────────────────────────────────────────────

function FilterPill({
  label,
  active,
  count,
  onClick,
}: {
  label: string;
  active: boolean;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '7px 14px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 700,
        cursor: 'pointer',
        flexShrink: 0,
        background: active ? 'var(--lime)' : 'var(--bg-surface)',
        border: `1px solid ${active ? 'rgba(10,14,12,0.12)' : 'var(--border)'}`,
        color: active ? 'var(--lime-ink)' : 'var(--text-secondary)',
        transition: 'all 0.18s ease',
      }}
    >
      <span>{label}</span>
      {typeof count === 'number' && (
        <span
          className="font-mono-num"
          style={{
            fontSize: 10,
            padding: '1px 6px',
            borderRadius: 999,
            background: active ? 'rgba(10,14,12,0.12)' : 'var(--bg-elevated)',
            color: active ? 'var(--lime-ink)' : 'var(--text-tertiary)',
          }}
        >
          {count}
        </span>
      )}
    </button>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type StatusFilter = 'ALL' | 'FREE' | 'CLASS' | 'LAB' | 'BREAK';

export default function FacultyPage() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [statusMap, setStatusMap] = useState<
    Record<string, ReturnType<typeof getCurrentFacultyStatus>>
  >({});

  // Compute live scheduled statuses client-side (avoids SSR timezone mismatch)
  useEffect(() => {
    const compute = () => {
      const next: Record<string, ReturnType<typeof getCurrentFacultyStatus>> = {};
      for (const f of FACULTY_PROFILES) {
        try {
          next[f.id] = getCurrentFacultyStatus(f.id);
        } catch {
          // ignore
        }
      }
      setStatusMap(next);
    };
    const timer = setTimeout(compute, 0);
    const interval = setInterval(compute, 60_000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  const counts = useMemo(() => {
    const vals = Object.values(statusMap).map(r => r.currentStatus);
    return {
      free: vals.filter(s => s === 'FREE').length,
      inClass: vals.filter(s => s === 'CLASS').length,
      inLab: vals.filter(s => s === 'LAB').length,
      busy: vals.filter(s => s === 'CLASS' || s === 'LAB').length,
      onBreak: vals.filter(s => s === 'BREAK' || s === 'LUNCH').length,
    };
  }, [statusMap]);

  const filtered = useMemo(() => {
    let list: FacultyProfile[] = FACULTY_PROFILES;

    if (query.trim()) {
      const results: SearchResult[] = searchFaculty(query, false);
      list = results.map(r => r.faculty);
    }

    if (statusFilter === 'BREAK') {
      list = list.filter(f => {
        const s = statusMap[f.id]?.currentStatus;
        return s === 'BREAK' || s === 'LUNCH';
      });
    } else if (statusFilter !== 'ALL') {
      list = list.filter(f => statusMap[f.id]?.currentStatus === statusFilter);
    }

    return list;
  }, [query, statusFilter, statusMap]);

  return (
    <div className="screen" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Hero Header */}
      <header
        style={{
          borderRadius: 'var(--radius-xl)',
          padding: '24px 22px 22px',
          background:
            'radial-gradient(circle at 86% 20%, rgba(200, 255, 62, 0.2), transparent 46%), radial-gradient(circle at 12% 84%, rgba(34, 229, 116, 0.22), transparent 45%), linear-gradient(145deg, #0B110E 0%, #101E17 100%)',
          color: '#FFFFFF',
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div
            className="font-mono-num"
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: 'var(--lime)',
              marginBottom: 6,
            }}
          >
            • SIT CSE III Sem 2026–27 · Section M
          </div>
          <h1
            className="font-condensed"
            style={{
              fontSize: 'clamp(2.1rem, 4.6vw, 3.1rem)',
              fontWeight: 800,
              lineHeight: 0.96,
              letterSpacing: '0.01em',
              textTransform: 'uppercase',
            }}
          >
            Faculty <span style={{ color: 'var(--lime)' }}>Directory</span>
          </h1>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.72)', marginTop: 8, maxWidth: 480 }}>
            Live scheduled availability, subjects taught, and weekly timetables at a glance.
          </p>
        </div>

        <div
          style={{
            width: 46,
            height: 46,
            borderRadius: 15,
            background: 'rgba(200, 255, 62, 0.14)',
            border: '1px solid rgba(200, 255, 62, 0.3)',
            color: 'var(--lime)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Users size={22} />
        </div>
      </header>

      {/* Bento Stats Strip */}
      <section className="faculty-stats-grid" aria-label="Faculty summary">
        <div
          style={{
            padding: '16px',
            borderRadius: 'var(--radius-lg)',
            background: 'linear-gradient(155deg, #0DA352 0%, #066C36 100%)',
            color: '#FFFFFF',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="font-display" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1 }}>
            {counts.free}
          </div>
          <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.85, marginTop: 6 }}>
            Free Now
          </div>
        </div>

        <div
          style={{
            padding: '16px',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--obsidian)',
            color: '#FFFFFF',
            border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="font-display" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1 }}>
            {counts.busy}
          </div>
          <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.72, marginTop: 6 }}>
            In Class / Lab
          </div>
        </div>

        <div
          style={{
            padding: '16px',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--lime)',
            color: 'var(--lime-ink)',
            border: '1px solid rgba(10,14,12,0.08)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="font-display" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1 }}>
            {FACULTY_PROFILES.length}
          </div>
          <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.76, marginTop: 6 }}>
            Total Faculty
          </div>
        </div>
      </section>

      {/* Search + Status Filter Controls */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-tertiary)',
              pointerEvents: 'none',
            }}
          />
          <input
            id="faculty-search"
            type="search"
            className="input"
            placeholder='Search faculty or subject… e.g. "OS", "Dr. Poornima"'
            value={query}
            onChange={e => setQuery(e.target.value)}
            style={{
              paddingLeft: 40,
              paddingRight: query ? 38 : 14,
              background: 'var(--bg-surface)',
              height: 44,
              borderRadius: 'var(--radius-md)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: 4,
                color: 'var(--text-tertiary)',
                display: 'flex',
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            gap: 8,
            overflowX: 'auto',
            paddingBottom: 2,
            scrollbarWidth: 'none',
          }}
        >
          <FilterPill
            label="All"
            count={FACULTY_PROFILES.length}
            active={statusFilter === 'ALL'}
            onClick={() => setStatusFilter('ALL')}
          />
          <FilterPill
            label="Free Now"
            count={counts.free}
            active={statusFilter === 'FREE'}
            onClick={() => setStatusFilter('FREE')}
          />
          <FilterPill
            label="In Class"
            count={counts.inClass}
            active={statusFilter === 'CLASS'}
            onClick={() => setStatusFilter('CLASS')}
          />
          <FilterPill
            label="In Lab"
            count={counts.inLab}
            active={statusFilter === 'LAB'}
            onClick={() => setStatusFilter('LAB')}
          />
          <FilterPill
            label="Break"
            count={counts.onBreak}
            active={statusFilter === 'BREAK'}
            onClick={() => setStatusFilter('BREAK')}
          />
        </div>
      </div>

      {/* Data Note */}
      <div
        style={{
          padding: '10px 14px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-sm)',
          fontSize: 12,
          color: 'var(--text-tertiary)',
          display: 'flex',
          gap: 8,
          alignItems: 'center',
        }}
      >
        <BookOpen size={13} style={{ flexShrink: 0, color: 'var(--accent)' }} />
        <span>
          Derived from the official Section M timetable — reflects <strong>scheduled</strong> availability, not physical location.
        </span>
      </div>

      {/* Responsive Faculty Grid */}
      {filtered.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '48px 24px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
            No matching faculty
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 6 }}>
            Try another faculty name, subject, or status filter.
          </div>
        </div>
      ) : (
        <div className="faculty-grid">
          {filtered.map((f, idx) => (
            <FacultyGridCard
              key={f.id}
              faculty={f}
              result={statusMap[f.id] ?? null}
              index={idx}
            />
          ))}
        </div>
      )}
    </div>
  );
}
