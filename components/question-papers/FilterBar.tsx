'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpDown, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  formatSemesterLabel,
  type QuestionPaperFacets,
  type QuestionPaperFilters,
  type QuestionPaperSort,
} from '@/lib/question-papers';

interface FilterBarProps {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  subjectCodeInput: string;
  onSubjectCodeInputChange: (value: string) => void;
  filters: QuestionPaperFilters;
  facets: QuestionPaperFacets | null;
  onFilterChange: (patch: Partial<QuestionPaperFilters>) => void;
  onClearAll: () => void;
  activeFilterCount: number;
}

export function FilterBar({
  searchInput,
  onSearchInputChange,
  subjectCodeInput,
  onSubjectCodeInputChange,
  filters,
  facets,
  onFilterChange,
  onClearAll,
  activeFilterCount,
}: FilterBarProps) {
  const [expanded, setExpanded] = useState(false);

  const sort: QuestionPaperSort = filters.sort ?? 'latest';
  const toggleSort = () => onFilterChange({ sort: sort === 'latest' ? 'oldest' : 'latest' });

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (filters.department && filters.department !== 'all') {
    activeChips.push({
      key: 'department',
      label: filters.department,
      onRemove: () => onFilterChange({ department: 'all' }),
    });
  }
  if (filters.semester && filters.semester !== 'all') {
    activeChips.push({
      key: 'semester',
      label: formatSemesterLabel(filters.semester),
      onRemove: () => onFilterChange({ semester: 'all' }),
    });
  }
  if (filters.examYear && filters.examYear !== 'all') {
    activeChips.push({
      key: 'year',
      label: filters.examYear,
      onRemove: () => onFilterChange({ examYear: 'all' }),
    });
  }
  if (filters.examMonth && filters.examMonth !== 'all') {
    activeChips.push({
      key: 'month',
      label: filters.examMonth,
      onRemove: () => onFilterChange({ examMonth: 'all' }),
    });
  }
  if (subjectCodeInput.trim()) {
    activeChips.push({
      key: 'code',
      label: `Code: ${subjectCodeInput.trim()}`,
      onRemove: () => onSubjectCodeInputChange(''),
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Primary search & controls row */}
      <div className="qp-search-row">
        <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 13,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-tertiary)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="search"
            className="input"
            value={searchInput}
            onChange={e => onSearchInputChange(e.target.value)}
            placeholder="Search subject name, title, or code..."
            aria-label="Search question papers by subject name, title, or code"
            id="qp-search-input"
            style={{
              paddingLeft: 38,
              paddingRight: searchInput ? 34 : 14,
              background: 'var(--bg-surface)',
              height: 42,
            }}
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => onSearchInputChange('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                border: 'none',
                background: 'transparent',
                color: 'var(--text-tertiary)',
                cursor: 'pointer',
                display: 'flex',
                padding: 2,
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            id="qp-toggle-filters-btn"
            onClick={() => setExpanded(prev => !prev)}
            className="btn-ghost"
            aria-expanded={expanded}
            style={{
              height: 42,
              padding: '0 14px',
              background: expanded || activeFilterCount > 0 ? 'rgba(var(--accent-rgb), 0.08)' : 'var(--bg-surface)',
              borderColor: expanded || activeFilterCount > 0 ? 'rgba(var(--accent-rgb), 0.35)' : 'var(--border)',
              color: expanded || activeFilterCount > 0 ? 'var(--accent)' : 'var(--text-secondary)',
              fontWeight: 600,
            }}
          >
            <SlidersHorizontal size={15} />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span
                style={{
                  minWidth: 18,
                  height: 18,
                  padding: '0 5px',
                  borderRadius: 999,
                  background: 'var(--accent)',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            id="qp-sort-btn"
            onClick={toggleSort}
            className="btn-ghost"
            aria-label={`Sort order: ${sort === 'latest' ? 'Latest first' : 'Oldest first'}. Click to switch.`}
            style={{
              height: 42,
              padding: '0 12px',
              background: 'var(--bg-surface)',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            <ArrowUpDown size={14} />
            <span>{sort === 'latest' ? 'Latest' : 'Oldest'}</span>
          </button>
        </div>
      </div>

      {/* Expandable filters panel */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: 'hidden' }}
          >
            <div
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div className="qp-filters-grid">
                <div>
                  <label htmlFor="qp-filter-code" className="qp-filter-label">
                    Subject Code
                  </label>
                  <input
                    id="qp-filter-code"
                    type="text"
                    className="input"
                    value={subjectCodeInput}
                    onChange={e => onSubjectCodeInputChange(e.target.value)}
                    placeholder="e.g. 22CS31"
                    style={{ height: 38, fontSize: 13 }}
                  />
                </div>

                <div>
                  <label htmlFor="qp-filter-dept" className="qp-filter-label">
                    Department
                  </label>
                  <select
                    id="qp-filter-dept"
                    className="input"
                    value={filters.department ?? 'all'}
                    onChange={e => onFilterChange({ department: e.target.value })}
                    style={{ height: 38, fontSize: 13 }}
                  >
                    <option value="all">All Departments</option>
                    {(facets?.departments ?? []).map(d => (
                      <option key={d.name} value={d.name}>
                        {d.name} ({d.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="qp-filter-sem" className="qp-filter-label">
                    Semester
                  </label>
                  <select
                    id="qp-filter-sem"
                    className="input"
                    value={filters.semester ?? 'all'}
                    onChange={e => onFilterChange({ semester: e.target.value })}
                    style={{ height: 38, fontSize: 13 }}
                  >
                    <option value="all">All Semesters</option>
                    {(facets?.semesters ?? []).map(s => (
                      <option key={s.name} value={s.name}>
                        {formatSemesterLabel(s.name)} ({s.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="qp-filter-year" className="qp-filter-label">
                    Exam Year
                  </label>
                  <select
                    id="qp-filter-year"
                    className="input"
                    value={filters.examYear ?? 'all'}
                    onChange={e => onFilterChange({ examYear: e.target.value })}
                    style={{ height: 38, fontSize: 13 }}
                  >
                    <option value="all">All Years</option>
                    {(facets?.years ?? []).map(y => (
                      <option key={y.name} value={y.name}>
                        {y.name} ({y.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="qp-filter-month" className="qp-filter-label">
                    Exam Month
                  </label>
                  <select
                    id="qp-filter-month"
                    className="input"
                    value={filters.examMonth ?? 'all'}
                    onChange={e => onFilterChange({ examMonth: e.target.value })}
                    style={{ height: 38, fontSize: 13 }}
                  >
                    <option value="all">All Months</option>
                    {(facets?.months ?? []).map(m => (
                      <option key={m.name} value={m.name}>
                        {m.name} ({m.count})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(activeFilterCount > 0 || searchInput.trim()) && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    id="qp-clear-filters-btn"
                    onClick={onClearAll}
                    className="btn-ghost"
                    style={{ padding: '6px 12px', fontSize: 12 }}
                  >
                    <X size={13} />
                    Clear all filters
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active filter chips */}
      {activeChips.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {activeChips.map(chip => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 600,
                background: 'rgba(var(--accent-rgb), 0.1)',
                color: 'var(--accent)',
                border: '1px solid rgba(var(--accent-rgb), 0.25)',
                cursor: 'pointer',
              }}
            >
              <span>{chip.label}</span>
              <X size={12} />
            </button>
          ))}
          <button
            type="button"
            onClick={onClearAll}
            style={{
              background: 'none',
              border: 'none',
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--text-tertiary)',
              cursor: 'pointer',
              padding: '4px 6px',
              textDecoration: 'underline',
            }}
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
