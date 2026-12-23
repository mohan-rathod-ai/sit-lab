'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, FileText, FolderTree, Loader2, RefreshCw } from 'lucide-react';
import {
  clearQuestionPapersCache,
  DEFAULT_PAGE_SIZE,
  fetchQuestionPaperById,
  fetchQuestionPaperFacets,
  fetchQuestionPapers,
  fetchQuestionPapersByIds,
  getBookmarkedPaperIds,
  setBookmarkedPaperIds,
  type QuestionPaper,
  type QuestionPaperErrorKind,
  type QuestionPaperFacets,
  type QuestionPaperFilters,
} from '@/lib/question-papers';
import { FilterBar } from '@/components/question-papers/FilterBar';
import { HierarchyBrowser } from '@/components/question-papers/HierarchyBrowser';
import { PDFViewerModal } from '@/components/question-papers/PDFViewerModal';
import { QuestionPaperCard } from '@/components/question-papers/QuestionPaperCard';
import {
  EmptyPapersState,
  PaperListSkeleton,
  QuestionPapersErrorState,
} from '@/components/question-papers/StatusStates';

type ViewMode = 'browse' | 'list' | 'bookmarks';

function QuestionPapersContent() {
  const searchParams = useSearchParams();
  const deepLinkedPaperId = searchParams.get('paper');

  // Navigation / mode state
  const [viewMode, setViewMode] = useState<ViewMode>('browse');
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<string | null>(null);

  // Search & filters (debounced inputs)
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [subjectCodeInput, setSubjectCodeInput] = useState('');
  const [debouncedCode, setDebouncedCode] = useState('');
  const [filters, setFilters] = useState<QuestionPaperFilters>({
    department: 'all',
    semester: 'all',
    examYear: 'all',
    examMonth: 'all',
    sort: 'latest',
  });

  // Facets & hierarchy metadata
  const [facets, setFacets] = useState<QuestionPaperFacets | null>(null);
  const [facetsLoading, setFacetsLoading] = useState(true);
  const [facetsError, setFacetsError] = useState<string | null>(null);
  const [facetsErrorKind, setFacetsErrorKind] = useState<QuestionPaperErrorKind | null>(null);

  // Paginated list state
  const [papers, setPapers] = useState<QuestionPaper[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listErrorKind, setListErrorKind] = useState<QuestionPaperErrorKind | null>(null);

  // Bookmarks (hydrated lazily on client)
  const [bookmarkOrder, setBookmarkOrder] = useState<string[]>(() => getBookmarkedPaperIds());
  const [bookmarkedPapers, setBookmarkedPapers] = useState<QuestionPaper[]>([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(false);
  const [bookmarksError, setBookmarksError] = useState<string | null>(null);
  const [bookmarksErrorKind, setBookmarksErrorKind] = useState<QuestionPaperErrorKind | null>(null);

  // Viewer & toast
  const [viewerPaper, setViewerPaper] = useState<QuestionPaper | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeqRef = useRef(0);
  const handledDeepLinkRef = useRef<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const bookmarkedIds = useMemo(() => new Set(bookmarkOrder), [bookmarkOrder]);

  const toggleBookmark = useCallback(
    (paperId: string) => {
      setBookmarkOrder(prev => {
        const exists = prev.includes(paperId);
        const next = exists ? prev.filter(id => id !== paperId) : [paperId, ...prev];
        setBookmarkedPaperIds(next);
        showToast(exists ? 'Removed from bookmarks' : 'Saved to bookmarks');
        return next;
      });
    },
    [showToast]
  );

  // Debounce search & subject code inputs (300ms)
  useEffect(() => {
    const id = setTimeout(() => {
      const next = searchInput.trim();
      setDebouncedSearch(next);
      if (next && viewMode === 'browse') setViewMode('list');
    }, 300);
    return () => clearTimeout(id);
  }, [searchInput, viewMode]);

  useEffect(() => {
    const id = setTimeout(() => {
      const next = subjectCodeInput.trim();
      setDebouncedCode(next);
      if (next && viewMode === 'browse') setViewMode('list');
    }, 300);
    return () => clearTimeout(id);
  }, [subjectCodeInput, viewMode]);

  // Active filter count (excluding sort)
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.department && filters.department !== 'all') count++;
    if (filters.semester && filters.semester !== 'all') count++;
    if (filters.examYear && filters.examYear !== 'all') count++;
    if (filters.examMonth && filters.examMonth !== 'all') count++;
    if (subjectCodeInput.trim()) count++;
    return count;
  }, [filters, subjectCodeInput]);

  // Fetch facets
  const loadFacets = useCallback(async (forceRefresh = false) => {
    setFacetsLoading(true);
    setFacetsError(null);
    setFacetsErrorKind(null);

    const res = await fetchQuestionPaperFacets({ forceRefresh });
    if (res.error || !res.data) {
      setFacetsError(res.error ?? 'Failed to load catalogue metadata.');
      setFacetsErrorKind(res.errorKind);
    } else {
      setFacets(res.data);
    }
    setFacetsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await loadFacets(false);
    };
    void init();
    return () => {
      active = false;
    };
  }, [loadFacets]);

  // Deep-link handling (?paper=<id>)
  useEffect(() => {
    if (!deepLinkedPaperId || handledDeepLinkRef.current === deepLinkedPaperId) return;
    handledDeepLinkRef.current = deepLinkedPaperId;

    fetchQuestionPaperById(deepLinkedPaperId).then(res => {
      if (res.data) {
        if (res.data.hasPdf) {
          setViewerPaper(res.data);
        } else {
          setSearchInput(res.data.subjectName);
          setViewMode('list');
          showToast('PDF not yet available for this paper.');
        }
      }
    });
  }, [deepLinkedPaperId, showToast]);

  // Merged query filters
  const effectiveFilters = useMemo<QuestionPaperFilters>(
    () => ({
      ...filters,
      search: debouncedSearch || undefined,
      subjectCode: debouncedCode || undefined,
    }),
    [filters, debouncedSearch, debouncedCode]
  );

  // Server-side paginated list query
  const loadListPage = useCallback(
    async (targetPage: number, append: boolean, forceRefresh = false) => {
      const seq = ++requestSeqRef.current;
      if (append) setLoadingMore(true);
      else setListLoading(true);
      setListError(null);
      setListErrorKind(null);

      const res = await fetchQuestionPapers({
        filters: effectiveFilters,
        page: targetPage,
        pageSize: DEFAULT_PAGE_SIZE,
        facetsSchema: facets?.schema,
        forceRefresh,
      });

      if (seq !== requestSeqRef.current) return;

      if (res.error || !res.data) {
        setListError(res.error ?? 'Failed to load question papers.');
        setListErrorKind(res.errorKind);
        if (!append) {
          setPapers([]);
          setTotalCount(0);
          setHasMore(false);
        }
      } else {
        setPapers(prev => (append ? [...prev, ...res.data!.items] : res.data!.items));
        setTotalCount(res.data.totalCount);
        setPage(res.data.page);
        setHasMore(res.data.hasMore);
      }

      setListLoading(false);
      setLoadingMore(false);
    },
    [effectiveFilters, facets?.schema]
  );

  useEffect(() => {
    if (viewMode !== 'list') return;
    let active = true;
    const run = async () => {
      if (!active) return;
      await loadListPage(1, false);
    };
    void run();
    return () => {
      active = false;
    };
  }, [viewMode, loadListPage]);

  // Load bookmarked papers from Supabase when Bookmarks tab is active
  useEffect(() => {
    if (viewMode !== 'bookmarks') return;
    let cancelled = false;

    const run = async () => {
      if (bookmarkOrder.length === 0) {
        setBookmarkedPapers([]);
        setBookmarksError(null);
        setBookmarksErrorKind(null);
        return;
      }

      setBookmarksLoading(true);
      setBookmarksError(null);
      setBookmarksErrorKind(null);

      const res = await fetchQuestionPapersByIds(bookmarkOrder);
      if (cancelled) return;
      if (res.error || !res.data) {
        setBookmarksError(res.error ?? 'Failed to load bookmarked papers.');
        setBookmarksErrorKind(res.errorKind);
      } else {
        setBookmarkedPapers(res.data);
      }
      setBookmarksLoading(false);
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [viewMode, bookmarkOrder]);

  const handleFilterChange = (patch: Partial<QuestionPaperFilters>) => {
    setFilters(prev => ({ ...prev, ...patch }));
    const changedFacet =
      patch.department !== undefined ||
      patch.semester !== undefined ||
      patch.examYear !== undefined ||
      patch.examMonth !== undefined;
    if (changedFacet && viewMode === 'browse') {
      setViewMode('list');
    }
  };

  const handleClearAll = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSubjectCodeInput('');
    setDebouncedCode('');
    setFilters({
      department: 'all',
      semester: 'all',
      examYear: 'all',
      examMonth: 'all',
      sort: 'latest',
    });
  };

  const handleManualRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    clearQuestionPapersCache();
    await loadFacets(true);
    if (viewMode === 'list') {
      await loadListPage(1, false, true);
    }
    setRefreshing(false);
    showToast('Catalogue refreshed');
  };

  const handleViewPdf = useCallback((paper: QuestionPaper) => {
    if (!paper.hasPdf || !paper.pdfUrl) return;
    setViewerPaper(paper);
  }, []);

  return (
    <div className="screen qp-screen">
      {/* Page Header — Editorial Obsidian Hero Card */}
      <header
        className="qp-hero-header"
        style={{
          marginBottom: 20,
          borderRadius: 'var(--radius-xl)',
          padding: '22px 22px 20px',
          background:
            'radial-gradient(circle at 88% 20%, rgba(200, 255, 62, 0.22), transparent 46%), radial-gradient(circle at 12% 85%, rgba(34, 229, 116, 0.2), transparent 45%), linear-gradient(145deg, #0B110E 0%, #101D16 100%)',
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
            • SIT Library Catalogue Archive
          </div>
          <h1
            className="font-condensed"
            style={{
              fontSize: 'clamp(2rem, 4.5vw, 3rem)',
              fontWeight: 800,
              letterSpacing: '0.01em',
              textTransform: 'uppercase',
              lineHeight: 0.96,
              color: '#FFFFFF',
            }}
          >
            Question <span style={{ color: 'var(--lime)' }}>Papers</span>
          </h1>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              marginTop: 12,
            }}
          >
            {facets ? (
              <>
                <span className="qp-hero-pill">
                  <strong className="font-mono-num">{facets.total.toLocaleString()}</strong> papers
                </span>
                <span className="qp-hero-pill">
                  <strong className="font-mono-num">{facets.departments.length}</strong> departments
                </span>
                {facets.withPdf > 0 && (
                  <span className="qp-hero-pill" style={{ borderColor: 'rgba(200,255,62,0.35)', color: 'var(--lime)' }}>
                    <strong className="font-mono-num">{facets.withPdf.toLocaleString()}</strong> PDFs ready
                  </span>
                )}
              </>
            ) : (
              <span className="qp-hero-pill">Department → Semester → Subject → Exam Year</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={refreshing}
          aria-label="Refresh question paper catalogue"
          title="Refresh catalogue"
          className="qp-icon-btn"
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.1)',
            borderColor: 'rgba(255,255,255,0.2)',
            color: '#FFFFFF',
            flexShrink: 0,
          }}
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : undefined} />
        </button>
      </header>

      {/* Search & Filter Bar */}
      <div style={{ marginBottom: 16 }}>
        <FilterBar
          searchInput={searchInput}
          onSearchInputChange={setSearchInput}
          subjectCodeInput={subjectCodeInput}
          onSubjectCodeInputChange={setSubjectCodeInput}
          filters={filters}
          facets={facets}
          onFilterChange={handleFilterChange}
          onClearAll={handleClearAll}
          activeFilterCount={activeFilterCount}
        />
      </div>

      {/* Mode Tabs */}
      <div
        role="tablist"
        aria-label="Question paper views"
        style={{
          display: 'inline-flex',
          gap: 4,
          padding: 4,
          borderRadius: 12,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          marginBottom: 18,
          maxWidth: '100%',
          overflowX: 'auto',
        }}
      >
        {(
          [
            { id: 'browse', label: 'Browse', icon: FolderTree },
            { id: 'list', label: 'All Papers', icon: FileText },
            {
              id: 'bookmarks',
              label: bookmarkOrder.length > 0 ? `Saved (${bookmarkOrder.length})` : 'Saved',
              icon: Bookmark,
            },
          ] as Array<{ id: ViewMode; label: string; icon: React.ElementType }>
        ).map(tab => {
          const Icon = tab.icon;
          const active = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setViewMode(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 14px',
                borderRadius: 9,
                border: 'none',
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--text-secondary)',
                fontSize: 13,
                fontWeight: active ? 650 : 550,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'background 0.15s ease, color 0.15s ease',
              }}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* View Content */}
      <main>
        {viewMode === 'browse' && (
          <HierarchyBrowser
            facets={facets}
            facetsLoading={facetsLoading}
            facetsError={facetsError}
            facetsErrorKind={facetsErrorKind}
            onRetryFacets={() => loadFacets(true)}
            selectedDepartment={selectedDepartment}
            selectedSemester={selectedSemester}
            onSelectDepartment={setSelectedDepartment}
            onSelectSemester={setSelectedSemester}
            sort={filters.sort ?? 'latest'}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={toggleBookmark}
            onViewPdf={handleViewPdf}
            onNotify={showToast}
          />
        )}

        {viewMode === 'list' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {!listLoading && !listError && (
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 500 }}>
                Showing {papers.length} of {totalCount.toLocaleString()}{' '}
                {totalCount === 1 ? 'paper' : 'papers'}
                {debouncedSearch ? ` for "${debouncedSearch}"` : ''}
              </div>
            )}

            {listLoading ? (
              <PaperListSkeleton count={6} />
            ) : listError ? (
              <QuestionPapersErrorState
                kind={listErrorKind}
                message={listError}
                onRetry={() => loadListPage(1, false, true)}
              />
            ) : papers.length === 0 ? (
              <EmptyPapersState
                title="No matching question papers"
                description="Try adjusting your search keywords, subject code, or filters."
                actionLabel={activeFilterCount > 0 || searchInput.trim() ? 'Clear all filters' : undefined}
                onAction={activeFilterCount > 0 || searchInput.trim() ? handleClearAll : undefined}
              />
            ) : (
              <>
                <div className="qp-papers-grid">
                  {papers.map((paper, idx) => (
                    <QuestionPaperCard
                      key={paper.id}
                      paper={paper}
                      isBookmarked={bookmarkedIds.has(paper.id)}
                      onToggleBookmark={toggleBookmark}
                      onViewPdf={handleViewPdf}
                      onNotify={showToast}
                      index={idx}
                    />
                  ))}
                </div>

                {hasMore && (
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={loadingMore}
                      onClick={() => loadListPage(page + 1, true)}
                      style={{
                        minWidth: 180,
                        justifyContent: 'center',
                        padding: '10px 20px',
                        background: 'var(--bg-surface)',
                        fontWeight: 600,
                      }}
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <span>Load more ({Math.max(0, totalCount - papers.length)} left)</span>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {viewMode === 'bookmarks' && (
          <div>
            {bookmarksLoading ? (
              <PaperListSkeleton count={3} />
            ) : bookmarksError ? (
              <QuestionPapersErrorState
                kind={bookmarksErrorKind}
                message={bookmarksError}
                onRetry={() => setBookmarkOrder(prev => [...prev])}
              />
            ) : bookmarkedPapers.length === 0 ? (
              <EmptyPapersState
                title="No saved papers yet"
                description="Tap the bookmark icon on any question paper card to save it here for quick revision."
                actionLabel="Browse departments"
                onAction={() => setViewMode('browse')}
              />
            ) : (
              <div className="qp-papers-grid">
                {bookmarkedPapers.map((paper, idx) => (
                  <QuestionPaperCard
                    key={paper.id}
                    paper={paper}
                    isBookmarked={bookmarkedIds.has(paper.id)}
                    onToggleBookmark={toggleBookmark}
                    onViewPdf={handleViewPdf}
                    onNotify={showToast}
                    index={idx}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* PDF Viewer Modal */}
      <PDFViewerModal paper={viewerPaper} onClose={() => setViewerPaper(null)} />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            role="status"
            aria-live="polite"
            style={{
              position: 'fixed',
              bottom: 'calc(var(--nav-height) + 16px)',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 140,
              padding: '9px 16px',
              borderRadius: 999,
              background: 'var(--text-primary)',
              color: 'var(--text-inverse)',
              fontSize: 13,
              fontWeight: 600,
              boxShadow: 'var(--shadow-md)',
              whiteSpace: 'nowrap',
            }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function QuestionPapersPage() {
  return (
    <Suspense
      fallback={
        <div className="screen qp-screen">
          <div style={{ marginBottom: 20 }}>
            <div className="skeleton" style={{ width: 200, height: 28, marginBottom: 8 }} />
            <div className="skeleton" style={{ width: 260, height: 14 }} />
          </div>
          <PaperListSkeleton count={4} />
        </div>
      }
    >
      <QuestionPapersContent />
    </Suspense>
  );
}
