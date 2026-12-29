'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Bookmark,
  ChevronRight,
  Clock,
  Folder,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
  AlertCircle,
  ExternalLink,
  Settings,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import {
  LIBRARY_CATEGORIES,
  getCategoryLabel,
  readLastLibraryPosition,
  readLibraryBookmarkIds,
  readRecentLibraryItems,
  recordRecentLibraryItem,
  saveLastLibraryPosition,
  toggleLibraryBookmarkId,
  type LibraryBrowseMode,
  type LibraryBrowseResponse,
  type LibraryItem,
  type LibrarySearchResponse,
  type RecentLibraryEntry,
} from '@/lib/library-types';
import { LibraryDocumentCard } from './LibraryDocumentCard';
import { LibraryAskBuddySheet } from './LibraryAskBuddySheet';
import { LibraryFileIcon } from './LibraryIcons';

interface AcademicLibraryViewProps {
  basePath?: '/library' | '/notes';
  bookmarksOnly?: boolean;
}

export function AcademicLibraryView({
  basePath = '/library',
  bookmarksOnly = false,
}: AcademicLibraryViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: appData } = useApp();

  const initialFolder = searchParams.get('folder') || null;
  const initialModeParam = searchParams.get('mode');
  const initialMode: LibraryBrowseMode =
    initialModeParam === 'explore' || initialModeParam === 'my-semester'
      ? initialModeParam
      : 'my-semester';
  const initialQuery = searchParams.get('q') || '';
  const initialCat = searchParams.get('category') || 'all';

  const [mode, setMode] = useState<LibraryBrowseMode>(initialMode);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(initialFolder);
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCat);
  const [semesterFilter, setSemesterFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  const [browseData, setBrowseData] = useState<LibraryBrowseResponse | null>(null);
  const [searchData, setSearchData] = useState<LibrarySearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bookmarkIds, setBookmarkIds] = useState<string[]>([]);
  const [recentItems, setRecentItems] = useState<RecentLibraryEntry[]>([]);
  const [buddyItem, setBuddyItem] = useState<LibraryItem | null>(null);
  const [positionRestored, setPositionRestored] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Hydrate client-side bookmarks & recents cleanly after mount
  useEffect(() => {
    queueMicrotask(() => {
      setBookmarkIds(readLibraryBookmarkIds());
      setRecentItems(readRecentLibraryItems());
      if (!bookmarksOnly && !initialFolder && !initialModeParam && !initialQuery) {
        const last = readLastLibraryPosition();
        if (last) {
          setCurrentFolderId(last.folderId);
          setMode(last.mode);
        }
      }
      setPositionRestored(true);
    });
  }, [bookmarksOnly, initialFolder, initialModeParam, initialQuery]);

  // Debounce metadata search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Build student personalization query params
  const studentQuery = useMemo(() => {
    const subjectNames = Object.keys(appData.attendanceTotals || {});
    const p = new URLSearchParams();
    if (appData.settings.department) p.set('department', appData.settings.department);
    if (appData.settings.semester) p.set('semester', appData.settings.semester);
    if (appData.settings.year) p.set('year', appData.settings.year);
    if (subjectNames.length > 0) p.set('subjects', subjectNames.slice(0, 15).join(','));
    return p;
  }, [appData.attendanceTotals, appData.settings.department, appData.settings.semester, appData.settings.year]);

  const isSearching =
    bookmarksOnly ||
    Boolean(debouncedQuery) ||
    categoryFilter !== 'all' ||
    semesterFilter !== 'all' ||
    departmentFilter !== 'all' ||
    subjectFilter !== 'all';

  const syncUrl = useCallback(
    (nextFolder: string | null, nextMode: LibraryBrowseMode, nextQuery: string, nextCat: string) => {
      if (bookmarksOnly) return;
      saveLastLibraryPosition(nextFolder, nextMode);
      const sp = new URLSearchParams();
      if (basePath === '/notes') sp.set('tab', 'library');
      if (nextFolder) sp.set('folder', nextFolder);
      if (nextMode === 'explore') sp.set('mode', 'explore');
      if (nextQuery) sp.set('q', nextQuery);
      if (nextCat !== 'all') sp.set('category', nextCat);
      const qs = sp.toString();
      router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
    },
    [basePath, bookmarksOnly, router]
  );

  useEffect(() => {
    if (!positionRestored) return;
    let cancelled = false;

    const run = async () => {
      setLoading(true);
      setError(null);

      try {
        if (bookmarksOnly) {
          if (bookmarkIds.length === 0) {
            if (!cancelled) {
              setSearchData({
                configured: true,
                status: {
                  driveKeyConfigured: false,
                  rootFolderId: '1Cg8kYHdVB4ZWl_Vv64ervFTJtTLgf9vp',
                  supabaseConfigured: false,
                  readyForSync: false,
                  missingEnvVars: [],
                  message: null,
                },
                query: '',
                searchScope: 'metadata',
                items: [],
                facets: { semesters: [], departments: [], subjects: [], categories: [], academicYears: [] },
                total: 0,
                page: 1,
                pageSize: 40,
                hasMore: false,
              });
              setLoading(false);
            }
            return;
          }
          const sp = new URLSearchParams({ ids: bookmarkIds.join(','), pageSize: '50' });
          const res = await fetch(`/api/library/search?${sp.toString()}`, { cache: 'no-store' });
          const json = (await res.json()) as LibrarySearchResponse;
          if (!res.ok) throw new Error(json.error || 'Failed to load bookmarks.');
          if (!cancelled) setSearchData(json);
        } else if (isSearching) {
          const sp = new URLSearchParams();
          if (debouncedQuery) sp.set('q', debouncedQuery);
          if (categoryFilter !== 'all') sp.set('category', categoryFilter);
          if (semesterFilter !== 'all') sp.set('semester', semesterFilter);
          if (departmentFilter !== 'all') sp.set('department', departmentFilter);
          if (subjectFilter !== 'all') sp.set('subject', subjectFilter);
          if (appData.settings.department) sp.set('studentDept', appData.settings.department);
          if (appData.settings.semester) sp.set('studentSem', appData.settings.semester);
          const res = await fetch(`/api/library/search?${sp.toString()}`, { cache: 'no-store' });
          const json = (await res.json()) as LibrarySearchResponse;
          if (!res.ok) throw new Error(json.error || 'Library search failed.');
          if (!cancelled) setSearchData(json);
        } else {
          const sp = new URLSearchParams(studentQuery.toString());
          sp.set('mode', mode);
          if (currentFolderId) sp.set('folder', currentFolderId);
          const res = await fetch(`/api/library/browse?${sp.toString()}`, { cache: 'no-store' });
          const json = (await res.json()) as LibraryBrowseResponse;
          if (!res.ok) throw new Error(json.error || 'Failed to load Academic Library.');
          if (!cancelled) setBrowseData(json);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to reach Academic Library.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    positionRestored,
    bookmarksOnly,
    bookmarkIds,
    isSearching,
    debouncedQuery,
    categoryFilter,
    semesterFilter,
    departmentFilter,
    subjectFilter,
    appData.settings.department,
    appData.settings.semester,
    studentQuery,
    mode,
    currentFolderId,
    reloadTick,
  ]);

  const handleOpenFolder = (folderId: string | null) => {
    setSearchInput('');
    setDebouncedQuery('');
    setCategoryFilter('all');
    setCurrentFolderId(folderId);
    syncUrl(folderId, mode, '', 'all');
  };

  const handleModeChange = (nextMode: LibraryBrowseMode) => {
    setMode(nextMode);
    syncUrl(currentFolderId, nextMode, debouncedQuery, categoryFilter);
  };

  const handleToggleBookmark = (item: LibraryItem) => {
    const next = toggleLibraryBookmarkId(item.id);
    setBookmarkIds(next);
  };

  const handleOpenDocument = (item: LibraryItem) => {
    const next = recordRecentLibraryItem(item);
    setRecentItems(next);
  };

  const activeFacets = (isSearching ? searchData?.facets : browseData?.facets) || {
    semesters: [],
    departments: [],
    subjects: [],
    categories: [],
    academicYears: [],
  };

  const configStatus = isSearching ? searchData?.status : browseData?.status;
  const isUnconfigured =
    !loading &&
    ((isSearching && searchData && !searchData.configured) ||
      (!isSearching && browseData && !browseData.configured));

  const visibleItems = isSearching ? searchData?.items || [] : browseData?.items || [];
  const visibleFolders = !isSearching ? browseData?.folders || [] : [];
  const featuredItems = !isSearching ? browseData?.featuredItems || [] : [];
  const breadcrumbs = browseData?.breadcrumbs || [{ id: null, name: 'Academic Library' }];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 112 }}>
      {/* Top Mode Switch + Search Bar */}
      {!bookmarksOnly && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <div
              role="tablist"
              aria-label="Library browsing mode"
              style={{
                display: 'inline-flex',
                gap: 4,
                padding: 4,
                borderRadius: 14,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
              }}
            >
              {(
                [
                  { id: 'my-semester', label: 'My Semester' },
                  { id: 'explore', label: 'Explore Library' },
                ] as const
              ).map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleModeChange(tab.id)}
                    style={{
                      minHeight: 38,
                      padding: '0 14px',
                      borderRadius: 10,
                      border: 'none',
                      background: active ? 'var(--accent)' : 'transparent',
                      color: active ? '#FFFFFF' : 'var(--text-secondary)',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                aria-label="Refresh Academic Library"
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={17} />
              </button>
              <Link
                href="/admin/library"
                prefetch={false}
                aria-label="Academic Library admin settings"
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textDecoration: 'none',
                }}
              >
                <Settings size={17} />
              </Link>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <div
              style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                minHeight: 46,
                padding: '0 12px',
                borderRadius: 14,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <Search size={17} color="var(--text-tertiary)" style={{ flexShrink: 0 }} />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search filenames, subjects, modules, semesters…"
                aria-label="Search Academic Library metadata"
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  fontSize: 13.5,
                }}
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedQuery('');
                  }}
                  aria-label="Clear search"
                  style={{
                    width: 32,
                    height: 32,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-tertiary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-label="Toggle filters"
              style={{
                minHeight: 46,
                minWidth: 46,
                padding: '0 12px',
                borderRadius: 14,
                border: `1px solid ${filtersOpen ? 'var(--accent)' : 'var(--border)'}`,
                background: filtersOpen ? 'var(--accent-light)' : 'var(--bg-surface)',
                color: filtersOpen ? 'var(--accent)' : 'var(--text-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <SlidersHorizontal size={16} />
              <span className="hidden sm:inline">Filters</span>
            </button>
          </div>

          <p style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: -2 }}>
            Searching file titles, subjects, modules, and folder metadata. Use Ask Buddy AI on a PDF to read its actual contents.
          </p>

          {filtersOpen && (
            <div
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                borderRadius: 16,
                padding: 14,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: 10,
              }}
            >
              <select
                className="input"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by document category"
              >
                <option value="all">All Types</option>
                {LIBRARY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>

              <select
                className="input"
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                aria-label="Filter by semester"
              >
                <option value="all">All Semesters</option>
                {activeFacets.semesters.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              <select
                className="input"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                aria-label="Filter by department"
              >
                <option value="all">All Departments</option>
                {activeFacets.departments.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                className="input"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter by subject"
              >
                <option value="all">All Subjects</option>
                {activeFacets.subjects.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Honest Unconfigured Setup Banner */}
      {isUnconfigured && configStatus && (
        <section
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 18,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertCircle size={20} color="#D97706" />
            <h2 className="font-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
              Connect Google Drive & Supabase to Load Resources
            </h2>
          </div>
          <p style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
            {configStatus.message || 'Academic Library metadata is stored in Supabase tables and synced from your approved Google Drive root folder. No placeholder files are shown.'}
          </p>
          {configStatus.missingEnvVars.length > 0 && (
            <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
              Missing server env: {configStatus.missingEnvVars.join(', ')}
            </p>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            <Link
              href="/admin/library"
              prefetch={false}
              style={{
                minHeight: 40,
                padding: '0 14px',
                borderRadius: 12,
                background: 'var(--accent)',
                color: '#FFFFFF',
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Settings size={14} />
              <span>Open Library Admin</span>
            </Link>
            <a
              href={`https://drive.google.com/drive/folders/${encodeURIComponent(configStatus.rootFolderId)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                minHeight: 40,
                padding: '0 14px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <ExternalLink size={14} />
              <span>View Source Drive Folder</span>
            </a>
          </div>
        </section>
      )}

      {/* Error & Retry State */}
      {error && (
        <div
          style={{
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            borderRadius: 16,
            padding: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 13.5, color: '#DC2626', fontWeight: 500 }}>{error}</span>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            style={{
              minHeight: 40,
              padding: '0 14px',
              borderRadius: 10,
              border: 'none',
              background: '#DC2626',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Breadcrumbs & Back Navigation */}
      {!bookmarksOnly && !isSearching && breadcrumbs.length > 1 && (
        <nav
          aria-label="Folder breadcrumbs"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            overflowX: 'auto',
            paddingBottom: 2,
          }}
        >
          <button
            type="button"
            onClick={() => {
              const parent = breadcrumbs[breadcrumbs.length - 2];
              handleOpenFolder(parent?.id ?? null);
            }}
            aria-label="Go up one folder"
            style={{
              minWidth: 38,
              height: 38,
              borderRadius: 10,
              border: '1px solid var(--border)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <ArrowLeft size={16} />
          </button>
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <div key={crumb.id ?? 'root'} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                {idx > 0 && <ChevronRight size={14} color="var(--text-tertiary)" />}
                <button
                  type="button"
                  disabled={isLast}
                  onClick={() => handleOpenFolder(crumb.id)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: isLast ? 'var(--text-primary)' : 'var(--accent)',
                    fontSize: 13,
                    fontWeight: isLast ? 700 : 600,
                    cursor: isLast ? 'default' : 'pointer',
                    padding: '6px 4px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {crumb.name}
                </button>
              </div>
            );
          })}
        </nav>
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 10,
            }}
          >
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="skeleton" style={{ height: 84, borderRadius: 16 }} />
            ))}
          </div>
          {[0, 1, 2].map((k) => (
            <div key={k} className="skeleton" style={{ height: 112, borderRadius: 18 }} />
          ))}
        </div>
      )}

      {/* Category Quick Filter Grid (Root browse only when synced categories exist) */}
      {!loading && !bookmarksOnly && !isSearching && !currentFolderId && activeFacets.categories.length > 0 && (
        <section aria-label="Browse by resource type">
          <h2
            className="font-display"
            style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}
          >
            Categories
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 10,
            }}
            className="sm:grid-cols-3 lg:grid-cols-4"
          >
            {activeFacets.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  syncUrl(null, mode, debouncedQuery, cat.id);
                }}
                style={{
                  minHeight: 64,
                  padding: 12,
                  borderRadius: 16,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-surface)',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 4,
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <span className="font-display" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {cat.label}
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)', fontVariantNumeric: 'tabular-nums' }}>
                  {cat.count} {cat.count === 1 ? 'file' : 'files'}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recently Opened Section */}
      {!loading && !bookmarksOnly && !isSearching && !currentFolderId && recentItems.length > 0 && (
        <section aria-label="Recently opened resources">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <Clock size={15} color="var(--text-tertiary)" />
            <h2 className="font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)' }}>
              Recently Opened
            </h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
            {recentItems.slice(0, 4).map((rec) => (
              <Link
                key={rec.id}
                href={`/library/resource/${encodeURIComponent(rec.id)}`}
                prefetch={false}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 16,
                  padding: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  textDecoration: 'none',
                  color: 'var(--text-primary)',
                }}
              >
                <LibraryFileIcon kind={rec.fileKind} size={18} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {rec.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2 }}>
                    {getCategoryLabel(rec.category)}
                    {rec.subject ? ` · ${rec.subject}` : ''}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Resources */}
      {!loading && !bookmarksOnly && !isSearching && !currentFolderId && featuredItems.length > 0 && (
        <section aria-label="Featured resources">
          <h2 className="font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
            Featured Resources
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
            {featuredItems.map((item) => (
              <LibraryDocumentCard
                key={item.id}
                item={item}
                isBookmarked={bookmarkIds.includes(item.id)}
                onToggleBookmark={handleToggleBookmark}
                onOpenDocument={handleOpenDocument}
                onAskBuddy={setBuddyItem}
              />
            ))}
          </div>
        </section>
      )}

      {/* Folder Grid (Responsive 2-col mobile / 3–4 col desktop) */}
      {!loading && !isSearching && visibleFolders.length > 0 && (
        <section aria-label="Folders">
          <h2 className="font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
            Folders · {visibleFolders.length}
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 10,
            }}
            className="sm:grid-cols-3 lg:grid-cols-4"
          >
            {visibleFolders.map((folder) => {
              const meta = [
                folder.semester,
                folder.department,
                `${folder.itemCount} ${folder.itemCount === 1 ? 'file' : 'files'}`,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => handleOpenFolder(folder.id)}
                  style={{
                    minHeight: 82,
                    padding: 14,
                    borderRadius: 18,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-surface)',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 8,
                    cursor: 'pointer',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: 'rgba(250, 204, 21, 0.22)',
                        color: '#B45309',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Folder size={18} fill="rgba(250, 204, 21, 0.55)" />
                    </span>
                    <ChevronRight size={15} color="var(--text-tertiary)" />
                  </div>
                  <div style={{ minWidth: 0, width: '100%' }}>
                    <div
                      className="font-display"
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {folder.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                      {meta}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Documents List */}
      {!loading && visibleItems.length > 0 && (
        <section aria-label="Documents">
          <h2 className="font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
            {bookmarksOnly
              ? `Bookmarked Documents · ${visibleItems.length}`
              : isSearching
                ? `Matching Documents · ${searchData?.total ?? visibleItems.length}`
                : `Documents · ${browseData?.totalItems ?? visibleItems.length}`}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
            {visibleItems.map((item) => (
              <LibraryDocumentCard
                key={item.id}
                item={item}
                isBookmarked={bookmarkIds.includes(item.id)}
                onToggleBookmark={handleToggleBookmark}
                onOpenDocument={handleOpenDocument}
                onAskBuddy={setBuddyItem}
              />
            ))}
          </div>
        </section>
      )}

      {/* Empty States */}
      {!loading && !isUnconfigured && !error && visibleFolders.length === 0 && visibleItems.length === 0 && (
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 18,
            padding: 28,
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          {bookmarksOnly ? <Bookmark size={28} color="var(--text-tertiary)" /> : <Folder size={28} color="var(--text-tertiary)" />}
          <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
            {bookmarksOnly
              ? 'No bookmarked documents yet'
              : isSearching
                ? 'No matching resources found'
                : 'No synchronized resources here yet'}
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)', maxWidth: 380, lineHeight: 1.5 }}>
            {bookmarksOnly
              ? 'Bookmark notes, lab manuals, or question papers from the Academic Library for quick revision.'
              : isSearching
                ? 'Try clearing a filter or switching to Explore Library to browse every accessible folder.'
                : 'Run an initial Google Drive sync from the Academic Library Admin Console once credentials and migrations are ready.'}
          </p>
        </div>
      )}

      <LibraryAskBuddySheet item={buddyItem} onClose={() => setBuddyItem(null)} />
    </div>
  );
}
