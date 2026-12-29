'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, FileText, FolderTree, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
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
import { CompactHeader } from '@/components/ui/CompactHeader';
import { useApp } from '@/lib/app-context';
import { runAIAnalysis } from '@/lib/ai-client';
import {
  readLibraryBookmarkIds,
  recordRecentLibraryItem,
  toggleLibraryBookmarkId,
  type LibraryItem,
  type LibrarySearchResponse,
} from '@/lib/library-types';
import { LibraryDocumentCard } from '@/components/library/LibraryDocumentCard';
import { LibraryAskBuddySheet } from '@/components/library/LibraryAskBuddySheet';

type ViewMode = 'browse' | 'list' | 'bookmarks';

function QuestionPapersContent() {
  const searchParams = useSearchParams();
  const deepLinkedPaperId = searchParams.get('paper');
  const { data: appData } = useApp();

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

  // Viewer, AI analysis & toast
  const [viewerPaper, setViewerPaper] = useState<QuestionPaper | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiSubject, setAiSubject] = useState('');
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState('');
  const [aiNeedsKey, setAiNeedsKey] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeqRef = useRef(0);
  const handledDeepLinkRef = useRef<string | null>(null);

  // Academic Library question papers (separate source, never duplicated into question_papers table)
  const [libraryPapers, setLibraryPapers] = useState<LibraryItem[]>([]);
  const [libraryConfigured, setLibraryConfigured] = useState(false);
  const [libraryBookmarkIds, setLibraryBookmarkIds] = useState<string[]>(() =>
    readLibraryBookmarkIds()
  );
  const [askLibraryItem, setAskLibraryItem] = useState<LibraryItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/library/search?category=question_paper&pageSize=12', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as LibrarySearchResponse;
      })
      .then((payload) => {
        if (cancelled || !payload) return;
        setLibraryConfigured(Boolean(payload.configured));
        setLibraryPapers(Array.isArray(payload.items) ? payload.items : []);
      })
      .catch(() => {
        // Non-blocking integration — silently keep primary question papers catalogue intact
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

  const handleOpenAnalyzer = () => {
    const contextPapers = viewMode === 'bookmarks' ? bookmarkedPapers : papers;
    if (!aiSubject) {
      const firstSub = contextPapers[0]?.subjectName || filters.department || '';
      setAiSubject(firstSub === 'all' ? '' : firstSub);
    }
    if (!aiInput.trim() && contextPapers.length > 0) {
      setAiInput(
        contextPapers
          .slice(0, 10)
          .map(
            (p) =>
              `- ${p.subjectName} (${p.subjectCode || 'code N/A'}) | ${p.semester} | ${p.examMonth || ''} ${p.examYear || ''}`
          )
          .join('\n')
      );
    }
    setAiOpen(true);
  };

  const handleRunAnalysis = async () => {
    if (!aiInput.trim() || aiLoading) return;
    setAiLoading(true);
    setAiOutput('');
    setAiNeedsKey(false);
    const res = await runAIAnalysis({
      mode: 'papers',
      subject: aiSubject.trim() || 'Selected Subject',
      content: aiInput.trim(),
      apiKey: appData.settings.aiApiKey || undefined,
      model: appData.settings.aiModel,
    });
    if (res.error) {
      setAiOutput(res.error);
      setAiNeedsKey(Boolean(res.needsKey));
    } else {
      setAiOutput(res.content || 'No analysis returned.');
    }
    setAiLoading(false);
  };

  return (
    <div className="screen qp-screen">
      {/* Compact 88–120px Header */}
      <CompactHeader
        eyebrow="SIT Library Catalogue"
        title="Question Papers"
        subtitle={
          facets
            ? `${facets.total.toLocaleString()} papers · ${facets.departments.length} depts${facets.withPdf > 0 ? ` · ${facets.withPdf.toLocaleString()} PDFs` : ''}`
            : 'Department → Semester → Subject → Year'
        }
        mascotSrc="/characters/study.webp"
        action={
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={handleOpenAnalyzer}
              aria-label="AI repeated-question analysis"
              title="AI Analysis"
              style={{
                minHeight: 40,
                padding: '0 11px',
                borderRadius: 12,
                background: '#FACC15',
                border: 'none',
                color: '#1E293B',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={14} />
              <span>AI Map</span>
            </button>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              aria-label="Refresh question paper catalogue"
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'rgba(255,255,255,0.2)',
                border: '1px solid rgba(255,255,255,0.3)',
                color: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: refreshing ? 'wait' : 'pointer',
              }}
            >
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : undefined} />
            </button>
          </div>
        }
      />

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

      {/* Academic Library Question Papers (live Google Drive metadata, not duplicated) */}
      <section
        aria-label="Academic Library question papers"
        style={{
          marginTop: 22,
          paddingTop: 16,
          borderTop: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 10,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2
              className="font-display"
              style={{
                fontSize: 15,
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              Academic Library Question Papers
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '2px 0 0' }}>
              {libraryPapers.length > 0
                ? `${libraryPapers.length} synced from the SIT Lab Google Drive library`
                : libraryConfigured
                  ? 'No Drive papers classified yet — browse all folders in Library'
                  : 'Browse Google Drive folders, papers, and study notes'}
            </p>
          </div>
          <Link
            href="/library?category=question_paper"
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--accent)',
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            View in Library →
          </Link>
        </div>

        {libraryPapers.length > 0 && (
          <div className="qp-papers-grid">
            {libraryPapers.map((item) => (
              <LibraryDocumentCard
                key={item.id}
                item={item}
                isBookmarked={libraryBookmarkIds.includes(item.id)}
                onToggleBookmark={(target) => {
                  const updated = toggleLibraryBookmarkId(target.id);
                  setLibraryBookmarkIds(updated);
                  showToast(
                    updated.includes(target.id)
                      ? 'Saved to Library bookmarks'
                      : 'Removed from Library bookmarks'
                  );
                }}
                onOpenDocument={(target) => recordRecentLibraryItem(target)}
                onAskBuddy={(target) => setAskLibraryItem(target)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Ask Buddy AI Sheet for Academic Library Papers */}
      <LibraryAskBuddySheet
        item={askLibraryItem}
        onClose={() => setAskLibraryItem(null)}
      />

      {/* PDF Viewer Modal */}
      <PDFViewerModal paper={viewerPaper} onClose={() => setViewerPaper(null)} />

      {/* AI Repeated-Question & Syllabus Mapping Modal */}
      {aiOpen && (
        <div className="modal-overlay" onClick={() => setAiOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 500, maxHeight: '85dvh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 className="font-display" style={{ fontSize: 16.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={16} color="var(--accent)" /> Repeated Questions &amp; Syllabus Map
              </h2>
              <button
                type="button"
                onClick={() => setAiOpen(false)}
                aria-label="Close AI analyzer"
                style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 6 }}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 10 }}>
              Paste questions or topics from past papers below to identify repeated themes and map them to syllabus modules.
            </p>
            <input
              className="input"
              placeholder="Subject name (e.g., Operating Systems)"
              value={aiSubject}
              onChange={(e) => setAiSubject(e.target.value)}
              style={{ marginBottom: 8 }}
            />
            <textarea
              className="input"
              rows={5}
              placeholder="Paste questions, topics, or paper list here…"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              style={{ resize: 'vertical', marginBottom: 10 }}
            />
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={aiLoading || !aiInput.trim()}
              style={{
                width: '100%',
                minHeight: 44,
                borderRadius: 12,
                border: 'none',
                background: aiLoading || !aiInput.trim() ? 'var(--bg-elevated)' : 'var(--accent)',
                color: aiLoading || !aiInput.trim() ? 'var(--text-tertiary)' : '#FFFFFF',
                fontSize: 13.5,
                fontWeight: 700,
                cursor: aiLoading || !aiInput.trim() ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              {aiLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              {aiLoading ? 'Analyzing…' : 'Analyze & Map to Syllabus'}
            </button>

            {aiOutput && (
              <div
                style={{
                  marginTop: 12,
                  padding: '12px',
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                  fontSize: 13,
                  lineHeight: 1.55,
                  color: 'var(--text-primary)',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {aiOutput}
              </div>
            )}
            {aiNeedsKey && (
              <Link href="/profile/ai" style={{ display: 'inline-block', marginTop: 10, fontSize: 12.5, fontWeight: 700, color: 'var(--accent)' }}>
                Configure AI Key in Profile →
              </Link>
            )}
          </div>
        </div>
      )}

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
