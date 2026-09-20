'use client';
import { useState, useMemo, useEffect } from 'react';
import { Search, Users, Clock, Filter, X, ChevronRight, BookOpen } from 'lucide-react';
import Link from 'next/link';
import {
  FACULTY_PROFILES,
  SUBJECT_RECORDS,
  FacultyProfile,
} from '@/lib/faculty-data';
import {
  getCurrentFacultyStatus,
  searchFaculty,
  STATUS_CONFIG,
  SlotType,
  SearchResult,
} from '@/lib/faculty-engine';
import { formatTime12 } from '@/lib/time-utils';

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status, small }: { status: SlotType; small?: boolean }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      padding: small ? '3px 8px' : '5px 12px',
      borderRadius: 20,
      fontSize: small ? 11 : 12,
      fontWeight: 700,
      background: cfg.color + '20',
      color: cfg.color,
      border: `1px solid ${cfg.color}40`,
      flexShrink: 0,
    }}>
      {cfg.emoji} {cfg.label}
    </span>
  );
}

// ─── Faculty Card ─────────────────────────────────────────────────────────────

function FacultyCard({ faculty }: { faculty: FacultyProfile }) {
  const [result, setResult] = useState<ReturnType<typeof getCurrentFacultyStatus> | null>(null);

  useEffect(() => {
    try {
      setResult(getCurrentFacultyStatus(faculty.id));
    } catch { /* ignore */ }
  }, [faculty.id]);

  const subjects = useMemo(
    () => SUBJECT_RECORDS.filter(s => s.facultyId === faculty.id),
    [faculty.id],
  );

  const initials = faculty.name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('');

  return (
    <Link
      href={`/faculty/${faculty.id}`}
      style={{ textDecoration: 'none', display: 'block' }}
    >
      <div
        className="animate-fade-up"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          padding: '16px',
          transition: 'all 0.2s ease',
          cursor: 'pointer',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Accent line based on status */}
        {result && (
          <div style={{
            position: 'absolute',
            left: 0, top: 0, bottom: 0,
            width: 4,
            background: STATUS_CONFIG[result.currentStatus].color,
            borderRadius: '4px 0 0 4px',
          }} />
        )}

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, paddingLeft: result ? 8 : 0 }}>
          {/* Avatar */}
          <div style={{
            width: 48, height: 48, borderRadius: 14, flexShrink: 0,
            background: `linear-gradient(135deg, var(--accent), #A855F7)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16, fontWeight: 800, color: 'white',
            boxShadow: '0 4px 12px rgba(var(--accent-rgb), 0.25)',
          }}>
            {initials}
          </div>

          {/* Info */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                  {faculty.name}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, fontWeight: 500 }}>
                  {faculty.department}
                </div>
              </div>
              <ChevronRight size={16} color="var(--text-tertiary)" style={{ flexShrink: 0, marginTop: 2 }} />
            </div>

            {/* Status */}
            {result && (
              <div style={{ marginTop: 10 }}>
                <StatusBadge status={result.currentStatus} small />
                {result.currentStatus === 'FREE' && result.currentPeriod && (
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={10} />
                    Free until {formatTime12(result.currentPeriod.endTime)}
                    {result.nextClass && ` · Next: ${result.nextClass.subjectName ?? result.nextClass.label} at ${formatTime12(result.nextClass.startTime)}`}
                  </div>
                )}
                {(result.currentStatus === 'CLASS' || result.currentStatus === 'LAB') && result.currentPeriod && (
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={10} />
                    {result.currentPeriod.subjectName} · until {formatTime12(result.currentPeriod.endTime)}
                    {result.currentPeriod.room && ` · ${result.currentPeriod.room}`}
                  </div>
                )}
              </div>
            )}

            {/* Subjects */}
            {subjects.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 10 }}>
                {subjects.slice(0, 3).map(s => (
                  <span key={s.id} style={{
                    fontSize: 10, fontWeight: 600, padding: '2px 7px',
                    background: 'var(--bg-base)', border: '1px solid var(--border)',
                    borderRadius: 6, color: 'var(--text-secondary)',
                  }}>
                    {s.icon} {s.shortName}
                  </span>
                ))}
                {subjects.length > 3 && (
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', padding: '2px 0' }}>
                    +{subjects.length - 3} more
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

// ─── Status Filter Pill ───────────────────────────────────────────────────────

function FilterPill({
  label, active, onClick,
}: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '7px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700,
        cursor: 'pointer', flexShrink: 0,
        background: active ? 'var(--accent)' : 'var(--bg-surface)',
        border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
        color: active ? 'white' : 'var(--text-secondary)',
        transition: 'all 0.2s cubic-bezier(0.34,1.56,0.64,1)',
        boxShadow: active ? '0 4px 10px rgba(var(--accent-rgb),0.25)' : 'none',
      }}
    >
      {label}
    </button>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type StatusFilter = 'ALL' | 'FREE' | 'CLASS' | 'LAB' | 'BREAK' | 'LUNCH';

export default function FacultyPage() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [statuses, setStatuses] = useState<Record<string, SlotType>>({});

  // Load real-time statuses for all faculty
  useEffect(() => {
    const map: Record<string, SlotType> = {};
    for (const f of FACULTY_PROFILES) {
      try {
        map[f.id] = getCurrentFacultyStatus(f.id).currentStatus;
      } catch {
        map[f.id] = 'NO_WORKING_PERIOD';
      }
    }
    setStatuses(map);
  }, []);

  // Filter faculty
  const filtered = useMemo(() => {
    let list: FacultyProfile[] = FACULTY_PROFILES;

    if (query.trim()) {
      const results: SearchResult[] = searchFaculty(query, false);
      list = results.map(r => r.faculty);
    }

    if (statusFilter !== 'ALL') {
      list = list.filter(f => statuses[f.id] === statusFilter);
    }

    return list;
  }, [query, statusFilter, statuses]);

  // Stats
  const freeCount = Object.values(statuses).filter(s => s === 'FREE').length;
  const busyCount = Object.values(statuses).filter(s => s === 'CLASS' || s === 'LAB').length;

  return (
    <div className="screen">
      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Users size={22} color="var(--accent)" />
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Faculty
          </h1>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
          SIT CSE III Sem 2026–27 · Section M
        </p>
      </div>

      {/* Quick Stats */}
      <div className="animate-fade-up" style={{
        display: 'flex', gap: 10, marginBottom: 20,
      }}>
        <div style={{
          flex: 1, padding: '14px', background: '#10B98115',
          border: '1px solid #10B98130', borderRadius: 'var(--radius-md)',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#10B981' }}>{freeCount}</div>
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, marginTop: 2 }}>🟢 Free Now</div>
        </div>
        <div style={{
          flex: 1, padding: '14px', background: '#EF444415',
          border: '1px solid #EF444430', borderRadius: 'var(--radius-md)',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#EF4444' }}>{busyCount}</div>
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, marginTop: 2 }}>🔴 In Class</div>
        </div>
        <div style={{
          flex: 1, padding: '14px', background: 'var(--bg-surface)',
          border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--accent)' }}>{FACULTY_PROFILES.length}</div>
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, marginTop: 2 }}>Total Faculty</div>
        </div>
      </div>

      {/* Search */}
      <div className="animate-fade-up" style={{ position: 'relative', marginBottom: 14 }}>
        <Search
          size={16}
          style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
        />
        <input
          id="faculty-search"
          type="text"
          placeholder='Search faculty or subject… e.g. "OS", "Dr. Poornima"'
          value={query}
          onChange={e => setQuery(e.target.value)}
          style={{
            width: '100%', padding: '12px 40px 12px 40px',
            background: 'var(--bg-surface)', border: '1.5px solid var(--border)',
            borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--text-primary)',
            outline: 'none', boxSizing: 'border-box',
          }}
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            style={{
              position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
              background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--text-tertiary)',
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Status Filters */}
      <div className="animate-fade-up" style={{
        display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, marginBottom: 20, scrollbarWidth: 'none',
      }}>
        <FilterPill label="All" active={statusFilter === 'ALL'} onClick={() => setStatusFilter('ALL')} />
        <FilterPill label="🟢 Free Now" active={statusFilter === 'FREE'} onClick={() => setStatusFilter('FREE')} />
        <FilterPill label="🔴 In Class" active={statusFilter === 'CLASS'} onClick={() => setStatusFilter('CLASS')} />
        <FilterPill label="🟠 In Lab" active={statusFilter === 'LAB'} onClick={() => setStatusFilter('LAB')} />
        <FilterPill label="🟡 Break" active={statusFilter === 'BREAK' || statusFilter === 'LUNCH'} onClick={() => setStatusFilter('BREAK')} />
      </div>

      {/* Data Note */}
      <div className="animate-fade-up" style={{
        padding: '10px 14px', background: 'var(--bg-surface)',
        border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
        fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 16,
        display: 'flex', gap: 8, alignItems: 'flex-start',
      }}>
        <BookOpen size={12} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          Availability is derived from the official timetable (Section M only).
          This shows <strong>scheduled</strong> availability — not physical location.
        </span>
      </div>

      {/* Faculty List */}
      {filtered.length === 0 ? (
        <div className="animate-fade-up" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>No results</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            Try searching by faculty name or subject name.
          </div>
        </div>
      ) : (
        <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(f => <FacultyCard key={f.id} faculty={f} />)}
        </div>
      )}

      <div style={{ height: 20 }} />
    </div>
  );
}
