'use client';

import Link from 'next/link';
import { Bookmark, ExternalLink, Sparkles, AlertTriangle } from 'lucide-react';
import {
  buildSafeDriveViewUrl,
  formatFileSize,
  formatLibraryDate,
  getCategoryLabel,
  isNewLibraryItem,
  type LibraryItem,
} from '@/lib/library-types';
import { FILE_KIND_META, LibraryFileIcon } from './LibraryIcons';

interface LibraryDocumentCardProps {
  item: LibraryItem;
  isBookmarked: boolean;
  onToggleBookmark: (item: LibraryItem) => void;
  onOpenDocument: (item: LibraryItem) => void;
  onAskBuddy: (item: LibraryItem) => void;
}

export function LibraryDocumentCard({
  item,
  isBookmarked,
  onToggleBookmark,
  onOpenDocument,
  onAskBuddy,
}: LibraryDocumentCardProps) {
  const viewUrl = buildSafeDriveViewUrl(item);
  const fileMeta = FILE_KIND_META[item.fileKind] || FILE_KIND_META.other;
  const sizeLabel = formatFileSize(item.fileSizeBytes);
  const modifiedLabel = formatLibraryDate(item.driveModifiedTime);
  const isNew = isNewLibraryItem(item);

  // Clean unboxed metadata tokens separated by typographic middots (zero pill clutter)
  const metaParts: string[] = [fileMeta.label];
  if (item.category && item.category !== 'uncategorized') {
    metaParts.push(getCategoryLabel(item.category));
  }
  if (item.subject) metaParts.push(item.subject);
  if (item.module) metaParts.push(item.module);
  if (sizeLabel) metaParts.push(sizeLabel);
  if (modifiedLabel) metaParts.push(modifiedLabel);

  return (
    <article
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: 18,
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
        <LibraryFileIcon kind={item.fileKind} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Link
            href={`/library/resource/${encodeURIComponent(item.id)}`}
            prefetch={false}
            style={{
              textDecoration: 'none',
              color: 'var(--text-primary)',
              display: 'block',
            }}
          >
            <h3
              className="font-display"
              style={{
                fontSize: 15,
                fontWeight: 600,
                lineHeight: 1.3,
                color: 'var(--text-primary)',
                overflowWrap: 'anywhere',
              }}
            >
              {item.title}
            </h3>
          </Link>

          <p
            style={{
              fontSize: 12,
              lineHeight: 1.45,
              color: 'var(--text-tertiary)',
              marginTop: 4,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {isNew && (
              <span style={{ color: '#0DA352', fontWeight: 700, marginRight: 6 }}>
                New ·
              </span>
            )}
            {item.isFeatured && (
              <span style={{ color: '#B45309', fontWeight: 700, marginRight: 6 }}>
                Featured ·
              </span>
            )}
            {metaParts.join(' · ')}
          </p>

          {item.isBrokenLink && (
            <p
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                marginTop: 6,
                fontSize: 12,
                color: '#DC2626',
                fontWeight: 600,
              }}
            >
              <AlertTriangle size={13} />
              <span>{item.brokenReason || 'Link needs review'}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleBookmark(item)}
          aria-label={isBookmarked ? `Remove ${item.title} from bookmarks` : `Bookmark ${item.title}`}
          aria-pressed={isBookmarked}
          style={{
            width: 44,
            height: 44,
            minWidth: 44,
            borderRadius: 12,
            border: '1px solid var(--border)',
            background: isBookmarked ? 'rgba(250, 204, 21, 0.18)' : 'var(--bg-elevated)',
            color: isBookmarked ? '#B45309' : 'var(--text-secondary)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <Bookmark size={18} fill={isBookmarked ? '#FACC15' : 'none'} />
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
          paddingTop: 10,
          borderTop: '1px solid var(--border)',
        }}
      >
        {viewUrl ? (
          <a
            href={viewUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpenDocument(item)}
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
              whiteSpace: 'nowrap',
            }}
          >
            <ExternalLink size={14} />
            <span>Open Document</span>
          </a>
        ) : (
          <span
            style={{
              minHeight: 40,
              padding: '0 14px',
              borderRadius: 12,
              background: 'var(--bg-elevated)',
              color: 'var(--text-tertiary)',
              fontSize: 12.5,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            Link unavailable
          </span>
        )}

        <button
          type="button"
          onClick={() => onAskBuddy(item)}
          style={{
            minHeight: 40,
            padding: '0 13px',
            borderRadius: 12,
            border: '1px solid var(--border-strong)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            fontSize: 13,
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <Sparkles size={14} color="#1D5CE5" />
          <span>Ask Buddy AI</span>
        </button>

        <Link
          href={`/library/resource/${encodeURIComponent(item.id)}`}
          prefetch={false}
          style={{
            marginLeft: 'auto',
            fontSize: 12.5,
            fontWeight: 600,
            color: 'var(--accent)',
            textDecoration: 'none',
            padding: '8px 4px',
            whiteSpace: 'nowrap',
          }}
        >
          Details
        </Link>
      </div>
    </article>
  );
}
