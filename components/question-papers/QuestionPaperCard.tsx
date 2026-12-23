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
  const [downloading, setDownloading] = useState(false);

  const deptMeta = getDepartmentVisualMeta(paper.department);

  const handleShare = async () => {
    const shareUrl = getPaperShareUrl(paper);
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
        // Ignore user cancel
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify?.('Link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('Could not copy link');
    }
  };

  const handleDownload = async () => {
    if (!paper.pdfUrl || downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(paper.pdfUrl, { mode: 'cors' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = paper.filename || `${paper.subjectCode || 'question-paper'}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 3000);
    } catch {
      // Cross-origin or auth-gated PDF: fall back to opening original URL in browser
      window.open(paper.pdfUrl, '_blank', 'noopener,noreferrer');
      onNotify?.('Opened PDF in browser for download');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.2) }}
      className="qp-paper-card"
    >
      {/* Top Row: Subject Title & Bookmark/Share quick actions */}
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
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                background: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border)',
              }}
            >
              {paper.subjectCode}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => onToggleBookmark(paper.id)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark paper'}
            aria-pressed={isBookmarked}
            className="qp-icon-btn"
            style={{
              color: isBookmarked ? 'var(--accent)' : 'var(--text-tertiary)',
              background: isBookmarked ? 'rgba(var(--accent-rgb), 0.1)' : 'transparent',
              borderColor: isBookmarked ? 'rgba(var(--accent-rgb), 0.28)' : 'var(--border)',
            }}
          >
            <Bookmark size={15} fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share question paper"
            className="qp-icon-btn"
            style={{
              color: copied ? '#059669' : 'var(--text-tertiary)',
              borderColor: copied ? 'rgba(5, 150, 105, 0.35)' : 'var(--border)',
            }}
          >
            {copied ? <Check size={15} /> : <Share2 size={15} />}
          </button>
        </div>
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
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          <FileText size={12} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{paper.filename}</span>
        </div>
      )}

      {/* Action Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginTop: 'auto',
          paddingTop: 6,
          borderTop: '1px solid var(--border)',
          flexWrap: 'wrap',
        }}
      >
        {paper.hasPdf ? (
          <>
            <button
              type="button"
              onClick={() => onViewPdf(paper)}
              className="btn-primary"
              style={{
                flex: 1,
                justifyContent: 'center',
                padding: '9px 14px',
                fontSize: 13,
                boxShadow: 'none',
              }}
            >
              <Eye size={14} />
              <span>View PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="btn-ghost"
              aria-label="Download PDF"
              style={{
                padding: '9px 13px',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <Download size={14} />
              <span>{downloading ? 'Saving...' : 'Download'}</span>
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
          </div>
        )}
      </div>
    </motion.article>
  );
}
