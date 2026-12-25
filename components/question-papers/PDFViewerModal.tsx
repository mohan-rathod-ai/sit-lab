'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  isMixedContentUrl,
  isSafeHttpUrl,
  type QuestionPaper,
} from '@/lib/question-papers';

interface PDFViewerModalProps {
  paper: QuestionPaper | null;
  onClose: () => void;
}

const MIN_SCALE = 0.6;
const MAX_SCALE = 3.0;
const SCALE_STEP = 0.25;

type ErrorReason = 'mixed_content' | 'auth' | 'not_found' | 'cors_or_network' | null;

function describeLoadFailure(err: unknown): { reason: ErrorReason; message: string } {
  const raw = err as { status?: number; message?: string; name?: string };
  const msg = (raw?.message ?? String(err ?? '')).toLowerCase();

  if (raw?.status === 401 || raw?.status === 403 || msg.includes('401') || msg.includes('403')) {
    return {
      reason: 'auth',
      message:
        'This PDF requires library authentication or is restricted. Open the original PDF in a new tab to sign in and view or download it.',
    };
  }
  if (raw?.status === 404 || msg.includes('404') || msg.includes('missing')) {
    return {
      reason: 'not_found',
      message:
        'This PDF could not be found at the provided link (404). It may have been moved or removed by the library server.',
    };
  }
  return {
    reason: 'cors_or_network',
    message:
      'Embedded preview is blocked by the library server (CORS, embedding headers, or network restriction). Open the original PDF in a new tab to view or download it directly.',
  };
}

export function PDFViewerModal({ paper, onClose }: PDFViewerModalProps) {
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [scale, setScale] = useState(1.1);
  const [isLoading, setIsLoading] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [errorReason, setErrorReason] = useState<ErrorReason>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [useIframeFallback, setUseIframeFallback] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  const modalRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfDocRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderTaskRef = useRef<any>(null);

  // Touch gesture refs (pinch-to-zoom + swipe navigation)
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1.1);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const validPdfUrl = paper?.pdfUrl && isSafeHttpUrl(paper.pdfUrl) ? paper.pdfUrl : null;
  const mixedContent = Boolean(validPdfUrl && isMixedContentUrl(validPdfUrl));

  // Render a single page onto canvas
  const renderPage = useCallback(async (pageNum: number, scaleVal: number) => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // Ignore cancel errors
      }
      renderTaskRef.current = null;
    }

    setIsRendering(true);
    try {
      const page = await doc.getPage(pageNum);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const baseViewport = page.getViewport({ scale: scaleVal });
      const hiDpiViewport = page.getViewport({ scale: scaleVal * dpr });

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = Math.floor(hiDpiViewport.width);
      canvas.height = Math.floor(hiDpiViewport.height);
      canvas.style.width = `${Math.floor(baseViewport.width)}px`;
      canvas.style.height = `${Math.floor(baseViewport.height)}px`;

      const task = page.render({
        canvasContext: ctx,
        canvas,
        viewport: hiDpiViewport,
      });
      renderTaskRef.current = task;
      await task.promise;
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name !== 'RenderingCancelledException') {
        console.error('[PDFViewer] Render error:', err);
      }
    } finally {
      setIsRendering(false);
    }
  }, []);

  // Load PDF document when modal opens with a valid URL
  useEffect(() => {
    if (!paper || !validPdfUrl) return;

    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let loadingTask: any = null;
    pdfDocRef.current = null;

    const load = async () => {
      setUseIframeFallback(false);
      setNumPages(0);
      setCurrentPage(1);
      setPageInput('1');

      // Detect HTTP PDF inside HTTPS site immediately (browsers block both XHR and iframe)
      if (isMixedContentUrl(validPdfUrl)) {
        setIsLoading(false);
        setErrorReason('mixed_content');
        setErrorMsg(
          'Your browser blocks embedding HTTP PDF links inside an HTTPS page for security (mixed-content restriction). Use "Open Original PDF in New Tab" or "Download PDF" to access the file directly.'
        );
        return;
      }

      setIsLoading(true);
      setErrorReason(null);
      setErrorMsg(null);

      try {
        const pdfjsLib = await import('pdfjs-dist');
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        // Never send cross-origin credentials; respect library access controls
        loadingTask = pdfjsLib.getDocument({
          url: validPdfUrl,
          withCredentials: false,
        });
        const doc = await loadingTask.promise;
        if (cancelled) {
          loadingTask.destroy?.().catch?.(() => {});
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);

        const firstPage = await doc.getPage(1);
        const naturalViewport = firstPage.getViewport({ scale: 1 });
        const containerWidth = (viewportRef.current?.clientWidth ?? window.innerWidth) - 32;
        const fitScale = Math.max(
          MIN_SCALE,
          Math.min(1.6, Number((containerWidth / naturalViewport.width).toFixed(2)))
        );
        setScale(fitScale);
        setIsLoading(false);
        await renderPage(1, fitScale);
      } catch (err) {
        if (cancelled) return;
        console.error('[PDFViewer] Load failed:', err);
        const failure = describeLoadFailure(err);
        setIsLoading(false);
        setErrorReason(failure.reason);
        setErrorMsg(failure.message);
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
      if (loadingTask?.destroy) {
        try {
          const maybePromise = loadingTask.destroy();
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {});
          }
        } catch {
          // ignore
        }
      }
      pdfDocRef.current = null;
    };
  }, [paper, validPdfUrl, renderPage]);

  // Re-render on page or zoom change
  useEffect(() => {
    if (!pdfDocRef.current || isLoading || errorMsg || useIframeFallback) return;
    renderPage(currentPage, scale);
    setPageInput(String(currentPage));
  }, [currentPage, scale, isLoading, errorMsg, useIframeFallback, renderPage]);

  // Lock body scroll while open
  useEffect(() => {
    if (!paper) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [paper]);

  // Track browser fullscreen state
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = modalRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        setIsFullscreen(prev => !prev);
      }
    } catch {
      setIsFullscreen(prev => !prev);
    }
  }, []);

  const goToPage = useCallback(
    (next: number) => {
      if (numPages <= 0) return;
      const clamped = Math.max(1, Math.min(numPages, next));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
    },
    [numPages]
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (!paper) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'Escape') {
        if (!document.fullscreenElement) onClose();
      } else if (e.key === 'ArrowRight') {
        goToPage(currentPage + 1);
      } else if (e.key === 'ArrowLeft') {
        goToPage(currentPage - 1);
      } else if (e.key === '+' || e.key === '=') {
        setScale(s => Math.min(MAX_SCALE, Number((s + SCALE_STEP).toFixed(2))));
      } else if (e.key === '-') {
        setScale(s => Math.max(MIN_SCALE, Number((s - SCALE_STEP).toFixed(2))));
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paper, currentPage, goToPage, onClose, toggleFullscreen]);

  // Mobile touch gestures: pinch-to-zoom & horizontal swipe page nav
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartScaleRef.current = scale;
      swipeStartRef.current = null;
    } else if (e.touches.length === 1) {
      swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchStartDistRef.current;
      const next = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, Number((pinchStartScaleRef.current * ratio).toFixed(2)))
      );
      setScale(next);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
    if (swipeStartRef.current && e.changedTouches.length === 1 && scale <= 1.25) {
      const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
      const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx < 0 && currentPage < numPages) goToPage(currentPage + 1);
        else if (dx > 0 && currentPage > 1) goToPage(currentPage - 1);
      }
      swipeStartRef.current = null;
    }
  };

  const handleShareLink = async () => {
    if (!validPdfUrl || !paper) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: paper.subjectName,
          url: validPdfUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(validPdfUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const fitToWidth = async () => {
    if (!pdfDocRef.current || !viewportRef.current) return;
    const page = await pdfDocRef.current.getPage(currentPage);
    const vp = page.getViewport({ scale: 1 });
    const containerWidth = viewportRef.current.clientWidth - 32;
    setScale(Math.max(MIN_SCALE, Math.min(2.0, Number((containerWidth / vp.width).toFixed(2)))));
  };

  if (!paper || !validPdfUrl) return null;

  const errorHeading =
    errorReason === 'mixed_content'
      ? 'HTTP PDF requires a new tab'
      : errorReason === 'auth'
        ? 'Authentication required'
        : errorReason === 'not_found'
          ? 'PDF unavailable (404)'
          : 'Embedded preview unavailable';

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label={`PDF Viewer: ${paper.subjectName}`}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'var(--bg-base)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Header Bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '10px 14px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border)',
          flexShrink: 0,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {paper.subjectName}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', gap: 8, marginTop: 1 }}>
            {paper.subjectCode && <span>{paper.subjectCode}</span>}
            <span>{paper.examDateLabel}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            onClick={handleShareLink}
            className="qp-icon-btn"
            aria-label="Share PDF link"
            title="Share PDF link"
            style={{ color: copied ? '#059669' : 'var(--text-secondary)' }}
          >
            {copied ? <Check size={16} /> : <Share2 size={16} />}
          </button>
          <a
            href={validPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="qp-icon-btn"
            aria-label="Open original PDF in new tab"
            title="Open original PDF in new tab"
            style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}
          >
            <ExternalLink size={16} />
          </a>
          <a
            href={validPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="qp-icon-btn"
            aria-label="Download original PDF"
            title="Download PDF"
            style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}
          >
            <Download size={16} />
          </a>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="qp-icon-btn"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            style={{ color: 'var(--text-secondary)' }}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="qp-icon-btn"
            aria-label="Close PDF viewer"
            title="Close"
            style={{ color: 'var(--text-primary)' }}
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {/* Main Viewport */}
      <div
        ref={viewportRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          flex: 1,
          overflow: 'auto',
          background: 'var(--bg-base)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: isLoading || (errorMsg && !useIframeFallback) ? 'center' : 'flex-start',
          padding: useIframeFallback ? 0 : 16,
          position: 'relative',
          touchAction: scale > 1.25 ? 'pan-x pan-y pinch-zoom' : 'pan-y',
        }}
      >
        {isLoading && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 24 }}>
            <Loader2 size={30} style={{ color: 'var(--accent)' }} className="animate-spin" />
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Loading question paper...</span>
          </div>
        )}

        {!isLoading && errorMsg && !useIframeFallback && (
          <div
            style={{
              maxWidth: 460,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-lg)',
              padding: 24,
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(245, 158, 11, 0.12)',
                color: '#D97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlertTriangle size={22} />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
              {errorHeading}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{errorMsg}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
              <a
                href={validPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary"
                style={{ textDecoration: 'none', boxShadow: 'none' }}
              >
                <ExternalLink size={14} />
                Open Original PDF in New Tab
              </a>
              <a
                href={validPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost"
                style={{ textDecoration: 'none' }}
              >
                <Download size={14} />
                Download PDF
              </a>
              {!mixedContent && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setUseIframeFallback(true)}
                >
                  Try Embedded View
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={handleShareLink}>
                {copied ? <Check size={14} /> : <Share2 size={14} />}
                <span>{copied ? 'Copied' : 'Share PDF Link'}</span>
              </button>
            </div>
          </div>
        )}

        {useIframeFallback && !mixedContent && (
          <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}>
            <div
              style={{
                padding: '8px 14px',
                background: 'var(--bg-elevated)',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                fontSize: 12,
                color: 'var(--text-secondary)',
              }}
            >
              <span>If the preview appears blank, open the original PDF directly.</span>
              <a
                href={validPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: 'var(--accent)',
                  fontWeight: 650,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <ExternalLink size={13} />
                Open in New Tab
              </a>
            </div>
            <iframe
              src={validPdfUrl}
              title={paper.subjectName}
              style={{
                flex: 1,
                width: '100%',
                border: 'none',
                background: '#fff',
              }}
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        {!isLoading && !errorMsg && !useIframeFallback && (
          <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
            <canvas
              ref={canvasRef}
              style={{
                borderRadius: 6,
                background: '#FFFFFF',
                boxShadow: 'var(--shadow-lg)',
                border: '1px solid var(--border)',
              }}
            />
            {isRendering && (
              <div
                style={{
                  position: 'absolute',
                  top: 10,
                  right: 10,
                  padding: '5px 8px',
                  borderRadius: 999,
                  background: 'var(--bg-overlay)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                <Loader2 size={12} className="animate-spin" />
                <span>Rendering</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Controls Toolbar */}
      {!errorMsg && !useIframeFallback && numPages > 0 && (
        <footer
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 14px',
            paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
            background: 'var(--bg-surface)',
            borderTop: '1px solid var(--border)',
            flexShrink: 0,
            flexWrap: 'wrap',
          }}
        >
          {/* Page navigation */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="qp-icon-btn"
              aria-label="Previous page"
              style={{ opacity: currentPage <= 1 ? 0.4 : 1 }}
            >
              <ChevronLeft size={16} />
            </button>
            <form
              onSubmit={e => {
                e.preventDefault();
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) goToPage(parsed);
                else setPageInput(String(currentPage));
              }}
              style={{ display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <input
                type="text"
                inputMode="numeric"
                value={pageInput}
                onChange={e => setPageInput(e.target.value.replace(/[^\d]/g, ''))}
                onBlur={() => {
                  const parsed = parseInt(pageInput, 10);
                  if (!Number.isNaN(parsed)) goToPage(parsed);
                  else setPageInput(String(currentPage));
                }}
                aria-label="Current page number"
                style={{
                  width: 42,
                  height: 30,
                  textAlign: 'center',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-base)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              />
              <span style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 500 }}>
                / {numPages}
              </span>
            </form>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= numPages}
              className="qp-icon-btn"
              aria-label="Next page"
              style={{ opacity: currentPage >= numPages ? 0.4 : 1 }}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Zoom controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              onClick={() => setScale(s => Math.max(MIN_SCALE, Number((s - SCALE_STEP).toFixed(2))))}
              disabled={scale <= MIN_SCALE}
              className="qp-icon-btn"
              aria-label="Zoom out"
              style={{ opacity: scale <= MIN_SCALE ? 0.4 : 1 }}
            >
              <ZoomOut size={15} />
            </button>
            <span
              style={{
                minWidth: 44,
                textAlign: 'center',
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--text-secondary)',
              }}
            >
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale(s => Math.min(MAX_SCALE, Number((s + SCALE_STEP).toFixed(2))))}
              disabled={scale >= MAX_SCALE}
              className="qp-icon-btn"
              aria-label="Zoom in"
              style={{ opacity: scale >= MAX_SCALE ? 0.4 : 1 }}
            >
              <ZoomIn size={15} />
            </button>
            <button
              type="button"
              onClick={fitToWidth}
              className="qp-icon-btn"
              aria-label="Fit width"
              title="Fit width"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
