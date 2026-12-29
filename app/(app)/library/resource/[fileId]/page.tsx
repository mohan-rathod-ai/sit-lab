'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  Bookmark,
  ChevronRight,
  ExternalLink,
  Share2,
  Sparkles,
  Check,
} from 'lucide-react';
import { CompactHeader } from '@/components/ui/CompactHeader';
import { LibraryFileIcon, FILE_KIND_META } from '@/components/library/LibraryIcons';
import { LibraryAskBuddySheet } from '@/components/library/LibraryAskBuddySheet';
import { LibraryDocumentCard } from '@/components/library/LibraryDocumentCard';
import {
  buildSafeDriveViewUrl,
  formatFileSize,
  formatLibraryDate,
  getCategoryLabel,
  readLibraryBookmarkIds,
  recordRecentLibraryItem,
  toggleLibraryBookmarkId,
  type LibraryBreadcrumb,
  type LibraryItem,
} from '@/lib/library-types';

interface ResourceApiPayload {
  configured: boolean;
  item: LibraryItem | null;
  breadcrumbs: LibraryBreadcrumb[];
  related: LibraryItem[];
  error?: string;
}

export default function LibraryResourcePage() {
  const params = useParams<{ fileId: string }>();
  const fileId = decodeURIComponent(params?.fileId || '');

  const [payload, setPayload] = useState<ResourceApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookmarkIds, setBookmarkIds] = useState<string[]>([]);
  const [buddyItem, setBuddyItem] = useState<LibraryItem | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setBookmarkIds(readLibraryBookmarkIds());
    });
    if (!fileId) return;

    const run = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/library/resource/${encodeURIComponent(fileId)}`, { cache: 'no-store' });
        const json = (await res.json()) as ResourceApiPayload;
        if (!cancelled) setPayload(json);
      } catch {
        if (!cancelled) {
          setPayload({
            configured: true,
            item: null,
            breadcrumbs: [{ id: null, name: 'Academic Library' }],
            related: [],
            error: 'Unable to load this resource.',
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  const handleToggleBookmark = (target: LibraryItem) => {
    setBookmarkIds(toggleLibraryBookmarkId(target.id));
  };

  const handleShare = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const item = payload?.item ?? null;
  const viewUrl = item ? buildSafeDriveViewUrl(item) : null;
  const isBookmarked = item ? bookmarkIds.includes(item.id) : false;

  return (
    <div className="screen" style={{ paddingBottom: 112 }}>
      <CompactHeader
        eyebrow="Academic Library"
        title={item?.title || 'Document Details'}
        subtitle={item ? [item.subject, item.module, item.semester].filter(Boolean).join(' · ') : 'Shareable SIT Lab resource'}
        backHref={item?.parentFolderId ? `/library?folder=${encodeURIComponent(item.parentFolderId)}` : '/library'}
        mascotSrc="/characters/study.webp"
      />

      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="skeleton" style={{ height: 180, borderRadius: 18 }} />
          <div className="skeleton" style={{ height: 96, borderRadius: 18 }} />
        </div>
      )}

      {!loading && (!item || payload?.error) && (
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 18,
            padding: 24,
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertTriangle size={26} color="#D97706" />
          <h2 className="font-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
            {payload && !payload.configured ? 'Academic Library Not Configured' : 'Resource Not Found'}
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)', maxWidth: 360 }}>
            {payload?.error || 'This document may have been moved, hidden, or not synchronized yet.'}
          </p>
          <Link
            href="/library"
            prefetch={false}
            style={{
              minHeight: 42,
              padding: '0 16px',
              borderRadius: 12,
              background: 'var(--accent)',
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 600,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            Back to Academic Library
          </Link>
        </div>
      )}

      {!loading && item && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Breadcrumbs */}
          {payload && payload.breadcrumbs.length > 0 && (
            <nav aria-label="Resource path" style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
              {payload.breadcrumbs.map((crumb, idx) => (
                <div key={crumb.id ?? 'root'} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {idx > 0 && <ChevronRight size={13} color="var(--text-tertiary)" />}
                  <Link
                    href={crumb.id ? `/library?folder=${encodeURIComponent(crumb.id)}` : '/library'}
                    prefetch={false}
                    style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent)', textDecoration: 'none' }}
                  >
                    {crumb.name}
                  </Link>
                </div>
              ))}
            </nav>
          )}

          {/* Main Detail Card */}
          <section
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: 18,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <LibraryFileIcon kind={item.fileKind} size={22} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 className="font-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.25 }}>
                  {item.title}
                </h2>
                <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 4 }}>
                  {(FILE_KIND_META[item.fileKind] || FILE_KIND_META.other).label} · {getCategoryLabel(item.category)}
                </p>
              </div>
            </div>

            <dl
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: 12,
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
                fontSize: 13,
              }}
            >
              {[
                { label: 'Subject', value: item.subject },
                { label: 'Module', value: item.module },
                { label: 'Semester', value: item.semester },
                { label: 'Department', value: item.department },
                { label: 'Academic Year', value: item.academicYear },
                { label: 'File Size', value: formatFileSize(item.fileSizeBytes) },
                { label: 'Modified', value: formatLibraryDate(item.driveModifiedTime) },
                { label: 'Original File', value: item.rawName },
              ]
                .filter((row) => Boolean(row.value))
                .map((row) => (
                  <div key={row.label}>
                    <dt style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginBottom: 2 }}>{row.label}</dt>
                    <dd style={{ fontWeight: 600, color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>{row.value}</dd>
                  </div>
                ))}
            </dl>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              {viewUrl && (
                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => recordRecentLibraryItem(item)}
                  style={{
                    minHeight: 44,
                    padding: '0 16px',
                    borderRadius: 12,
                    background: 'var(--accent)',
                    color: '#FFFFFF',
                    fontSize: 13.5,
                    fontWeight: 600,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <ExternalLink size={15} />
                  <span>Open Document</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setBuddyItem(item)}
                style={{
                  minHeight: 44,
                  padding: '0 14px',
                  borderRadius: 12,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                  fontSize: 13.5,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <Sparkles size={15} color="#1D5CE5" />
                <span>Ask Buddy AI</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleBookmark(item)}
                aria-pressed={isBookmarked}
                style={{
                  minHeight: 44,
                  padding: '0 14px',
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: isBookmarked ? 'rgba(250, 204, 21, 0.2)' : 'var(--bg-surface)',
                  color: isBookmarked ? '#B45309' : 'var(--text-primary)',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <Bookmark size={15} fill={isBookmarked ? '#FACC15' : 'none'} />
                <span>{isBookmarked ? 'Saved' : 'Bookmark'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                style={{
                  minHeight: 44,
                  padding: '0 14px',
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                {copied ? <Check size={15} color="#0DA352" /> : <Share2 size={15} />}
                <span>{copied ? 'Copied' : 'Share'}</span>
              </button>
            </div>
          </section>

          {/* Related Items in Folder */}
          {payload && payload.related.length > 0 && (
            <section>
              <h3 className="font-display" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
                More in This Folder
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
                {payload.related.map((rel) => (
                  <LibraryDocumentCard
                    key={rel.id}
                    item={rel}
                    isBookmarked={bookmarkIds.includes(rel.id)}
                    onToggleBookmark={handleToggleBookmark}
                    onOpenDocument={(doc) => recordRecentLibraryItem(doc)}
                    onAskBuddy={setBuddyItem}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <LibraryAskBuddySheet item={buddyItem} onClose={() => setBuddyItem(null)} />
    </div>
  );
}
