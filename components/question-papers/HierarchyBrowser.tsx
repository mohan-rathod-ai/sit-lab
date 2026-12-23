'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronDown, ChevronRight, FolderOpen } from 'lucide-react';
import {
  compareSemesters,
  fetchHierarchyPapers,
  formatSemesterLabel,
  getDepartmentVisualMeta,
  groupPapersBySubjectAndYear,
  type QuestionPaper,
  type QuestionPaperErrorKind,
  type QuestionPaperFacets,
  type QuestionPaperSort,
} from '@/lib/question-papers';
import { DepartmentGrid } from './DepartmentGrid';
import { QuestionPaperCard } from './QuestionPaperCard';
import {
  DepartmentGridSkeleton,
  EmptyPapersState,
  PaperListSkeleton,
  QuestionPapersErrorState,
  SemesterGridSkeleton,
} from './StatusStates';

interface HierarchyBrowserProps {
  facets: QuestionPaperFacets | null;
  facetsLoading: boolean;
  facetsError: string | null;
  facetsErrorKind: QuestionPaperErrorKind | null;
  onRetryFacets: () => void;
  selectedDepartment: string | null;
  selectedSemester: string | null;
  onSelectDepartment: (dept: string | null) => void;
  onSelectSemester: (sem: string | null) => void;
  sort: QuestionPaperSort;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (id: string) => void;
  onViewPdf: (paper: QuestionPaper) => void;
  onNotify: (message: string) => void;
}

export function HierarchyBrowser({
  facets,
  facetsLoading,
  facetsError,
  facetsErrorKind,
  onRetryFacets,
  selectedDepartment,
  selectedSemester,
  onSelectDepartment,
  onSelectSemester,
  sort,
  bookmarkedIds,
  onToggleBookmark,
  onViewPdf,
  onNotify,
}: HierarchyBrowserProps) {
  const [papers, setPapers] = useState<QuestionPaper[]>([]);
  const [loadingPapers, setLoadingPapers] = useState(false);
  const [papersError, setPapersError] = useState<string | null>(null);
  const [papersErrorKind, setPapersErrorKind] = useState<QuestionPaperErrorKind | null>(null);
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());
  const [reloadTick, setReloadTick] = useState(0);

  // Semesters available for the selected department
  const departmentSemesters = useMemo(() => {
    if (!facets || !selectedDepartment) return [];
    return facets.departmentSemesters
      .filter(row => row.department === selectedDepartment)
      .sort((a, b) => compareSemesters(a.semester, b.semester));
  }, [facets, selectedDepartment]);

  // Fetch papers when both department and semester are chosen
  useEffect(() => {
    if (!selectedDepartment || !selectedSemester) {
      return;
    }

    let cancelled = false;
    const run = async () => {
      setLoadingPapers(true);
      setPapersError(null);
      setPapersErrorKind(null);

      const res = await fetchHierarchyPapers({
        department: selectedDepartment,
        semester: selectedSemester,
        sort,
        facetsSchema: facets?.schema,
      });
      if (cancelled) return;
      if (res.error || !res.data) {
        setPapersError(res.error ?? 'Failed to load papers.');
        setPapersErrorKind(res.errorKind);
        setPapers([]);
      } else {
        setPapers(res.data);
        const groups = groupPapersBySubjectAndYear(res.data, sort);
        setExpandedSubjects(new Set(groups.slice(0, 3).map(g => g.subjectKey)));
      }
      setLoadingPapers(false);
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [selectedDepartment, selectedSemester, sort, facets?.schema, reloadTick]);

  const subjectGroups = useMemo(
    () => groupPapersBySubjectAndYear(papers, sort),
    [papers, sort]
  );

  const toggleSubject = (key: string) => {
    setExpandedSubjects(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allExpanded = subjectGroups.length > 0 && expandedSubjects.size === subjectGroups.length;
  const toggleAllSubjects = () => {
    if (allExpanded) {
      setExpandedSubjects(new Set());
    } else {
      setExpandedSubjects(new Set(subjectGroups.map(g => g.subjectKey)));
    }
  };

  // Initial error / loading states
  if (facetsError && !facets) {
    return (
      <QuestionPapersErrorState
        kind={facetsErrorKind}
        message={facetsError}
        onRetry={onRetryFacets}
      />
    );
  }

  // Breadcrumb navigation
  const showBreadcrumb = Boolean(selectedDepartment);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {showBreadcrumb && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            fontSize: 13,
          }}
        >
          <button
            type="button"
            onClick={() => {
              if (selectedSemester) onSelectSemester(null);
              else onSelectDepartment(null);
            }}
            className="btn-ghost"
            style={{ padding: '6px 10px', fontSize: 12 }}
            aria-label="Go back"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>

          <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                onSelectDepartment(null);
                onSelectSemester(null);
              }}
              style={{
                border: 'none',
                background: 'none',
                color: 'var(--text-tertiary)',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              Departments
            </button>
            <ChevronRight size={13} style={{ color: 'var(--text-tertiary)' }} />
            <button
              type="button"
              onClick={() => onSelectSemester(null)}
              style={{
                border: 'none',
                background: 'none',
                color: selectedSemester ? 'var(--text-tertiary)' : 'var(--text-primary)',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: selectedSemester ? 500 : 700,
              }}
            >
              {selectedDepartment}
            </button>
            {selectedSemester && (
              <>
                <ChevronRight size={13} style={{ color: 'var(--text-tertiary)' }} />
                <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                  {formatSemesterLabel(selectedSemester)}
                </span>
              </>
            )}
          </nav>
        </div>
      )}

      {/* Level 1: Department Grid */}
      {!selectedDepartment && (
        <>
          {facetsLoading ? (
            <DepartmentGridSkeleton />
          ) : !facets || facets.departments.length === 0 ? (
            <EmptyPapersState
              title="No departments available"
              description="No question papers were returned from public.question_papers yet. New records added to Supabase will appear here automatically."
            />
          ) : (
            <DepartmentGrid
              departments={facets.departments}
              onSelect={dept => {
                onSelectDepartment(dept);
                onSelectSemester(null);
              }}
            />
          )}
        </>
      )}

      {/* Level 2: Semesters for Selected Department */}
      {selectedDepartment && !selectedSemester && (
        <>
          {facetsLoading ? (
            <SemesterGridSkeleton />
          ) : departmentSemesters.length === 0 ? (
            <EmptyPapersState
              title="No semesters found"
              description={`No question papers were found under ${selectedDepartment}.`}
              actionLabel="Back to departments"
              onAction={() => onSelectDepartment(null)}
            />
          ) : (
            <div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {selectedDepartment}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                  Select a semester to browse subjects and examination years
                </div>
              </div>

              <div className="qp-sem-grid">
                {departmentSemesters.map((item, idx) => {
                  const deptMeta = getDepartmentVisualMeta(selectedDepartment);
                  return (
                    <motion.button
                      key={item.semester}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.25) }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => onSelectSemester(item.semester)}
                      className="qp-sem-card"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            background: `${deptMeta.accentHex}14`,
                            color: deptMeta.accentHex,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <FolderOpen size={17} />
                        </div>
                        <ChevronRight size={15} style={{ color: 'var(--text-tertiary)' }} />
                      </div>
                      <div style={{ textAlign: 'left', marginTop: 10 }}>
                        <div style={{ fontSize: 15, fontWeight: 650, color: 'var(--text-primary)' }}>
                          {formatSemesterLabel(item.semester)}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                          {item.count} {item.count === 1 ? 'paper' : 'papers'}
                          {item.pdfCount > 0 ? ` · ${item.pdfCount} PDF` : ''}
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Level 3-5: Subject → Examination Year → Question Papers */}
      {selectedDepartment && selectedSemester && (
        <>
          {loadingPapers ? (
            <PaperListSkeleton count={4} />
          ) : papersError ? (
            <QuestionPapersErrorState
              kind={papersErrorKind}
              message={papersError}
              onRetry={() => setReloadTick(t => t + 1)}
            />
          ) : subjectGroups.length === 0 ? (
            <EmptyPapersState
              title="No papers found"
              description={`No papers were found in ${selectedDepartment} · ${formatSemesterLabel(selectedSemester)}.`}
              actionLabel="Choose another semester"
              onAction={() => onSelectSemester(null)}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {formatSemesterLabel(selectedSemester)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                    {subjectGroups.length} {subjectGroups.length === 1 ? 'subject' : 'subjects'} · {papers.length}{' '}
                    {papers.length === 1 ? 'paper' : 'papers'}
                  </div>
                </div>
                {subjectGroups.length > 1 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={toggleAllSubjects}
                    style={{ fontSize: 12, padding: '6px 12px' }}
                  >
                    {allExpanded ? 'Collapse all' : 'Expand all'}
                  </button>
                )}
              </div>

              {subjectGroups.map(group => {
                const isOpen = expandedSubjects.has(group.subjectKey);
                return (
                  <section
                    key={group.subjectKey}
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSubject(group.subjectKey)}
                      aria-expanded={isOpen}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '14px 16px',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 15, fontWeight: 650, color: 'var(--text-primary)' }}>
                            {group.subjectName}
                          </span>
                          {group.subjectCode && (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                padding: '1px 7px',
                                borderRadius: 6,
                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                                background: 'var(--bg-elevated)',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--border)',
                              }}
                            >
                              {group.subjectCode}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 3 }}>
                          {group.paperCount} {group.paperCount === 1 ? 'paper' : 'papers'} · {group.years.length}{' '}
                          {group.years.length === 1 ? 'exam year' : 'exam years'}
                          {group.pdfCount > 0 ? ` · ${group.pdfCount} PDF` : ''}
                        </div>
                      </div>
                      <ChevronDown
                        size={18}
                        style={{
                          color: 'var(--text-tertiary)',
                          flexShrink: 0,
                          transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.2s ease',
                        }}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          style={{ overflow: 'hidden' }}
                        >
                          <div
                            style={{
                              padding: '0 16px 16px',
                              borderTop: '1px solid var(--border)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 16,
                              paddingTop: 14,
                            }}
                          >
                            {group.years.map(yearGroup => (
                              <div key={yearGroup.yearLabel}>
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    marginBottom: 10,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: 11,
                                      fontWeight: 700,
                                      letterSpacing: '0.06em',
                                      textTransform: 'uppercase',
                                      color: 'var(--text-tertiary)',
                                    }}
                                  >
                                    {yearGroup.yearLabel}
                                  </span>
                                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                                  <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                                    {yearGroup.papers.length}
                                  </span>
                                </div>
                                <div className="qp-papers-grid">
                                  {yearGroup.papers.map((paper, idx) => (
                                    <QuestionPaperCard
                                      key={paper.id}
                                      paper={paper}
                                      isBookmarked={bookmarkedIds.has(paper.id)}
                                      onToggleBookmark={onToggleBookmark}
                                      onViewPdf={onViewPdf}
                                      onNotify={onNotify}
                                      index={idx}
                                    />
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
