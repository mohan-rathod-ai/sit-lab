'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bookmark,
  Calendar,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Share2,
} from 'lucide-react';
import {
  formatSemesterLabel,
  getDepartmentVisualMeta,
  getPaperShareUrl,
  isMixedContentUrl,
  type QuestionPaper,
} from '@/lib/question-papers';

interface QuestionPaperCardProps {
  paper: QuestionPaper;
  isBookmarked: boolean;
  onToggleBookmark: (paperId: string) => void;
  onViewPdf: (paper: QuestionPaper) => void;
  onNotify?: (message: string) => void;
  index?: number;
}

export function QuestionPaperCard({
  paper,
  isBookmarked,
  onToggleBookmark,
  onViewPdf,
  onNotify,
  index = 0,
}: QuestionPaperCardProps) {
  const [copied, setCopied] = useState(false);

  const deptMeta = getDepartmentVisualMeta(paper.department);
  const isHttpOnHttps = paper.hasPdf && isMixedContentUrl(paper.pdfUrl);

  const handleShare = async () => {
    const shareUrl = getPaperShareUrl(paper);
    if (!shareUrl) {
      onNotify?.('Link unavailable');
      return;
    }
    const shareText = [
      paper.subjectName,
      paper.subjectCode ? `(${paper.subjectCode})` : null,
      paper.semester !== 'Unclassified' ? `· ${formatSemesterLabel(paper.semester)}` : null,
      paper.examDateLabel !== 'Date unavailable' ? `· ${paper.examDateLabel}` : null,
    ]
      .filter(Boolean)
      .join(' ');

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: paper.subjectName,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify?.(paper.hasPdf ? 'PDF link copied to clipboard' : 'Link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('Could not copy link');
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.2) }}
      className="qp-paper-card"
    >
      {/* Top Row: Subject Title & Bookmark quick toggle */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3
            style={{
              fontSize: 15,
              fontWeight: 650,
              color: 'var(--text-primary)',
              lineHeight: 1.35,
              letterSpacing: '-0.01em',
              wordBreak: 'break-word',
            }}
          >
            {paper.subjectName}
          </h3>
          {paper.subjectCode && (
            <span
              style={{
                display: 'inline-block',
                marginTop: 5,
                padding: '2px 7px',
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 650,
                fontFamily: 'var(--font-mono)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border)',
              }}
            >
              {paper.subjectCode}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleBookmark(paper.id)}
          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark paper'}
          aria-pressed={isBookmarked}
          className="qp-icon-btn"
          style={{
            flexShrink: 0,
            color: isBookmarked ? 'var(--accent)' : 'var(--text-tertiary)',
            background: isBookmarked ? 'rgba(var(--accent-rgb), 0.1)' : 'transparent',
            borderColor: isBookmarked ? 'rgba(var(--accent-rgb), 0.28)' : 'var(--border)',
          }}
        >
          <Bookmark size={15} fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Metadata Badges */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <span
          title={
            paper.usedDepartmentSearchFallback
              ? `Search group: ${paper.department}`
              : paper.department
          }
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '3px 9px',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 600,
            color: deptMeta.accentHex,
            background: `${deptMeta.accentHex}12`,
            border: `1px solid ${deptMeta.accentHex}24`,
            maxWidth: '100%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {paper.department}
        </span>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '3px 9px',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 600,
            background: 'var(--bg-base)',
            color: paper.semester === 'Unclassified' ? 'var(--text-tertiary)' : 'var(--text-secondary)',
            border: '1px solid var(--border)',
          }}
        >
          {formatSemesterLabel(paper.semester)}
        </span>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '3px 9px',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 550,
            background: 'var(--bg-base)',
            color: paper.examDateLabel === 'Date unavailable' ? 'var(--text-tertiary)' : 'var(--text-secondary)',
            border: '1px solid var(--border)',
          }}
        >
          <Calendar size={11} />
          {paper.examDateLabel}
        </span>

        {isHttpOnHttps && (
          <span
            title="External HTTP PDF link — opens in a new tab if browser blocks embedding"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '3px 8px',
              borderRadius: 999,
              fontSize: 10,
              fontWeight: 650,
              fontFamily: 'var(--font-mono)',
              background: 'rgba(245, 158, 11, 0.12)',
              color: '#B45309',
              border: '1px solid rgba(245, 158, 11, 0.28)',
            }}
          >
            HTTP
          </span>
        )}
      </div>

      {/* Filename */}
      {paper.filename && (
        <div
          title={paper.filename}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            color: 'var(--text-tertiary)',
            fontFamily: 'var(--font-mono)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          <FileText size={12} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{paper.filename}</span>
        </div>
      )}

      {/* Action Bar: Direct pdf_url actions (never fall back to record_url when pdf_url exists) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginTop: 'auto',
          paddingTop: 10,
          borderTop: '1px solid var(--border)',
          flexWrap: 'wrap',
        }}
      >
        {paper.hasPdf && paper.pdfUrl ? (
          <>
            <button
              type="button"
              onClick={() => onViewPdf(paper)}
              className="btn-primary"
              style={{
                flex: '1 1 110px',
                justifyContent: 'center',
                padding: '9px 12px',
                fontSize: 12.5,
                boxShadow: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              <Eye size={14} />
              <span>View PDF</span>
            </button>

            <a
              href={paper.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost"
              aria-label={`Download PDF: ${paper.subjectName}`}
              title="Open original PDF download URL"
              style={{
                flex: '1 1 118px',
                justifyContent: 'center',
                padding: '9px 12px',
                fontSize: 12.5,
                fontWeight: 600,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              <Download size={14} />
              <span>Download PDF</span>
            </a>

            <button
              type="button"
              onClick={handleShare}
              className="btn-ghost"
              aria-label="Share PDF Link"
              title="Share direct PDF link"
              style={{
                width: '100%',
                justifyContent: 'center',
                padding: '8px 12px',
                fontSize: 12,
                fontWeight: 600,
                color: copied ? '#059669' : 'var(--text-secondary)',
                borderColor: copied ? 'rgba(5, 150, 105, 0.35)' : 'var(--border)',
                background: copied ? 'rgba(5, 150, 105, 0.08)' : 'transparent',
              }}
            >
              {copied ? <Check size={13} /> : <Share2 size={13} />}
              <span>{copied ? 'PDF Link Copied' : 'Share PDF Link'}</span>
            </button>
          </>
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              width: '100%',
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: 'var(--text-tertiary)',
                fontWeight: 500,
              }}
            >
              PDF not yet available.
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {paper.recordUrl && (
                <a
                  href={paper.recordUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost"
                  style={{
                    padding: '7px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                    textDecoration: 'none',
                    color: 'var(--accent)',
                    borderColor: 'rgba(var(--accent-rgb), 0.3)',
                    background: 'rgba(var(--accent-rgb), 0.06)',
                  }}
                >
                  <ExternalLink size={13} />
                  <span>Open Library Record</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share paper link"
                className="qp-icon-btn"
                style={{
                  color: copied ? '#059669' : 'var(--text-tertiary)',
                  borderColor: copied ? 'rgba(5, 150, 105, 0.35)' : 'var(--border)',
                }}
              >
                {copied ? <Check size={14} /> : <Share2 size={14} />}
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.article>
  );
}
