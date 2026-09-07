'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload, Loader2,
  X, FileText, Sparkles, Send,
  ChevronLeft, ChevronRight, ZoomIn, ZoomOut,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { sendAIMessage, type AIMessage } from '@/lib/ai-client';

interface PDFAnnotation {
  id: string;
  text: string;
  type: 'highlight' | 'important' | 'definition' | 'question';
  pageNum: number;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  note?: string;
}

const TYPE_CONFIG = {
  highlight:  { color: '#FEF08A', border: '#EAB308', label: '✨ Key Point', emoji: '⭐' },
  important:  { color: '#FCA5A5', border: '#EF4444', label: '🔴 Important', emoji: '🔴' },
  definition: { color: '#86EFAC', border: '#22C55E', label: '📖 Definition', emoji: '📖' },
  question:   { color: '#BAE6FD', border: '#0EA5E9', label: '❓ Question',   emoji: '❓' },
};

const QUICK_ASKS = [
  'Summarize this document',
  'What are the key formulas?',
  'Create a 5-question quiz',
  'Explain the main concept simply',
  'What will come in the exam?',
];

export default function PDFPage() {
  const { data } = useApp();
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfText, setPdfText] = useState('');
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [annotations, setAnnotations] = useState<PDFAnnotation[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'view' | 'highlights' | 'chat'>('view');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfDocRef = useRef<any>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMsgs, isChatLoading]);

  // Render PDF page to canvas using PDF.js (npm package, no CDN)
  const renderPage = useCallback(async (pageNum: number, scaleVal: number) => {
    if (!pdfDocRef.current) return;
    setIsRendering(true);
    try {
      const page = await pdfDocRef.current.getPage(pageNum);
      const viewport = page.getViewport({ scale: scaleVal });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: ctx, viewport }).promise;
    } catch (err) {
      console.error('Page render error:', err);
    }
    setIsRendering(false);
  }, []);

  useEffect(() => {
    if (pdfDocRef.current) {
      renderPage(currentPage, scale);
    }
  }, [currentPage, scale, renderPage]);

  const extractPDFText = async (file: File): Promise<string> => {
    try {
      // Dynamic import — uses the installed npm package (no CDN)
      const pdfjsLib = await import('pdfjs-dist');

      // Use CDN worker matching the installed pdfjs-dist version (Turbopack-compatible)
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      pdfDocRef.current = pdfDoc;
      setNumPages(pdfDoc.numPages);
      setCurrentPage(1);

      let fullText = '';
      for (let i = 1; i <= Math.min(pdfDoc.numPages, 30); i++) {
        const page = await pdfDoc.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item: unknown) => (item as { str: string }).str)
          .join(' ');
        fullText += `\n--- Page ${i} ---\n${pageText}`;
      }

      // Render first page
      await renderPage(1, scale);
      return fullText;
    } catch (err) {
      console.error('PDF extraction error:', err);
      return 'Could not extract text from this PDF. Try a text-based PDF (not scanned).';
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file.type.includes('pdf')) return;
    setPdfFile(file);
    setIsExtracting(true);
    setAnnotations([]);
    setChatMsgs([]);
    pdfDocRef.current = null;
    try {
      const text = await extractPDFText(file);
      setPdfText(text);
    } catch {
      setPdfText('Could not extract text.');
    }
    setIsExtracting(false);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  }, []);

  const analyzeWithAI = async () => {
    if (!pdfText || !data.settings.aiApiKey) return;
    setIsAnalyzing(true);
    try {
      const prompt = `You are an expert academic study assistant. Analyze this PDF content and extract:

1. **KEY POINTS** (up to 8 most important concepts/facts)
2. **IMPORTANT** (critical things to remember for exams, up to 5)
3. **DEFINITIONS** (key terms with brief definitions, up to 6)
4. **LIKELY EXAM QUESTIONS** (3-5 questions this content could generate)

Format your response as JSON with this structure:
{"highlights": [{"text": "...", "type": "highlight|important|definition|question", "pageHint": "..."}]}

PDF Content:
${pdfText.slice(0, 4000)}`;

      const result = await sendAIMessage(
        data.settings.aiApiKey,
        data.settings.aiModel,
        [{ role: 'user', content: prompt }]
      );

      if (result.content) {
        try {
          const jsonMatch = result.content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            const newAnnotations: PDFAnnotation[] = (parsed.highlights || [])
              .slice(0, 20)
              .map((h: { text: string; type: string }, i: number) => ({
                id: `ann-${i}`,
                text: h.text,
                type: h.type as PDFAnnotation['type'],
                pageNum: 1,
              }));
            setAnnotations(newAnnotations);
            setActiveTab('highlights');
            setChatMsgs([{
              role: 'assistant',
              content: `📄 Analyzed **"${pdfFile?.name}"** — found ${newAnnotations.length} key points! Ask me anything about this document. 🎓`,
              note: result.note,
            }]);
          }
        } catch {
          setChatMsgs([{ role: 'assistant', content: result.content || 'Analysis complete! Ask me anything.' }]);
          setActiveTab('chat');
        }
      } else {
        setChatMsgs([{ role: 'assistant', content: result.error || '❌ Analysis failed. Please try again.' }]);
      }
    } catch {
      setChatMsgs([{ role: 'assistant', content: '❌ Analysis failed. Please try again.' }]);
    }
    setIsAnalyzing(false);
  };

  const sendChat = async (msg: string) => {
    if (!msg.trim() || isChatLoading || !data.settings.aiApiKey) return;
    const userText = msg.trim();
    setChatInput('');
    setChatMsgs((prev) => [...prev, { role: 'user', content: userText }]);
    setIsChatLoading(true);

    const contextMsg = pdfText
      ? `You are helping a student understand a PDF document. Document content:\n${pdfText.slice(0, 3000)}\n\nStudent question: ${userText}`
      : userText;

    const history: AIMessage[] = chatMsgs.slice(-6).map((m) => ({ role: m.role, content: m.content }));

    const result = await sendAIMessage(
      data.settings.aiApiKey,
      data.settings.aiModel,
      [...history, { role: 'user', content: contextMsg }],
      'You are an expert academic tutor helping a student understand PDF content. Be clear, structured, and use examples. Focus on exam-relevant content.'
    );

    setChatMsgs((prev) => [...prev, {
      role: 'assistant',
      content: result.content || result.error || 'No response.',
      note: result.note,
    }]);
    setIsChatLoading(false);
  };

  const resetPDF = () => {
    setPdfFile(null);
    setPdfText('');
    setAnnotations([]);
    setChatMsgs([]);
    setNumPages(0);
    setCurrentPage(1);
    pdfDocRef.current = null;
  };

  return (
    <div className="screen">
      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
          📄 PDF Study Helper
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
          Upload any PDF — AI will analyze, highlight & explain
        </p>
      </div>

      {/* Upload zone */}
      {!pdfFile ? (
        <div
          ref={dropRef}
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileInputRef.current?.click()}
          className="animate-fade-up"
          style={{
            border: '2.5px dashed var(--accent)',
            borderRadius: 'var(--radius-xl)',
            padding: '52px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            background: 'rgba(var(--accent-rgb), 0.04)',
            transition: 'all 0.25s ease',
            marginBottom: 24,
          }}
        >
          <div style={{ fontSize: 56, marginBottom: 16, animation: 'float-gentle 2.5s ease-in-out infinite' }}>📄</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent)', marginBottom: 8 }}>
            Drop PDF here or tap to upload
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>
            Lecture notes, textbook chapters, assignments — any PDF
          </div>
          <input ref={fileInputRef} type="file" accept=".pdf" style={{ display: 'none' }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); }} />
        </div>
      ) : (
        <>
          {/* File info */}
          <div className="animate-fade-up" style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px',
            background: 'var(--bg-surface)', border: '1px solid rgba(var(--accent-rgb),0.2)',
            borderRadius: 'var(--radius-md)', marginBottom: 16,
          }}>
            <FileText size={22} color="var(--accent)" style={{ flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {pdfFile.name}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                {isExtracting ? '⏳ Extracting text...' : `${(pdfFile.size / 1024).toFixed(0)} KB · ${numPages} pages`}
              </div>
            </div>
            <button onClick={resetPDF} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 4 }}>
              <X size={18} />
            </button>
          </div>

          {/* AI Analyze button */}
          {!isExtracting && pdfText && annotations.length === 0 && (
            <button
              onClick={analyzeWithAI}
              disabled={isAnalyzing || !data.settings.aiApiKey}
              className="btn-primary animate-fade-up"
              style={{ width: '100%', justifyContent: 'center', marginBottom: 16, padding: '14px', fontSize: 15, borderRadius: 'var(--radius-md)' }}
              id="analyze-pdf-btn"
            >
              {isAnalyzing ? (
                <><Loader2 size={20} className="animate-spin" /> Analyzing PDF...</>
              ) : (
                <><Sparkles size={20} /> 🤖 Analyze with AI & Extract Key Points</>
              )}
            </button>
          )}

          {!data.settings.aiApiKey && (
            <div style={{ padding: '12px 16px', background: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: 12, marginBottom: 16, fontSize: 13, color: '#92400E' }}>
              ⚠️ Add your OpenRouter API key in <strong>Profile → AI Assistant</strong> to enable AI analysis.
            </div>
          )}

          {/* Tabs */}
          <div className="animate-fade-up" style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
            {[
              { id: 'view',       label: 'View PDF',                         icon: '📄' },
              { id: 'highlights', label: `Highlights (${annotations.length})`, icon: '✨' },
              { id: 'chat',       label: 'Ask AI',                           icon: '🤖' },
            ].map((tab) => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id as 'view' | 'highlights' | 'chat')}
                style={{
                  flex: 1, padding: '10px 6px', borderRadius: 'var(--radius-md)', fontSize: 11, fontWeight: 700, cursor: 'pointer',
                  border: `1.5px solid ${activeTab === tab.id ? 'var(--accent)' : 'var(--border)'}`,
                  background: activeTab === tab.id ? 'var(--accent)' : 'var(--bg-surface)',
                  color: activeTab === tab.id ? 'white' : 'var(--text-secondary)',
                  transition: 'all 0.2s ease',
                }}>
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>

          {/* PDF Viewer — canvas-based (no iframe/CDN) */}
          {activeTab === 'view' && (
            <div className="animate-fade-up">
              {/* Page controls */}
              {numPages > 0 && (
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 16px', background: 'var(--bg-surface)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)', marginBottom: 8, gap: 12,
                }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage <= 1}
                      style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-base)', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
                      <ChevronLeft size={16} />
                    </button>
                    <span style={{ padding: '6px 12px', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {currentPage} / {numPages}
                    </span>
                    <button onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))} disabled={currentPage >= numPages}
                      style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-base)', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => setScale((s) => Math.max(0.5, s - 0.2))}
                      style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-base)', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
                      <ZoomOut size={14} />
                    </button>
                    <span style={{ padding: '6px 8px', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                      {Math.round(scale * 100)}%
                    </span>
                    <button onClick={() => setScale((s) => Math.min(3, s + 0.2))}
                      style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-base)', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
                      <ZoomIn size={14} />
                    </button>
                  </div>
                </div>
              )}

              <div style={{
                border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
                overflow: 'auto', maxHeight: 520, background: '#f5f5f5',
                display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
                padding: 12,
              }}>
                {isExtracting || isRendering ? (
                  <div style={{ padding: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                    <Loader2 size={32} color="var(--accent)" style={{ animation: 'spin 1s linear infinite' }} />
                    <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                      {isExtracting ? 'Loading PDF...' : 'Rendering page...'}
                    </span>
                  </div>
                ) : (
                  <canvas
                    ref={canvasRef}
                    style={{ maxWidth: '100%', borderRadius: 4, boxShadow: '0 4px 24px rgba(0,0,0,0.15)' }}
                  />
                )}
              </div>

              {numPages === 0 && !isExtracting && (
                <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-tertiary)', fontSize: 13 }}>
                  PDF is loading — please wait...
                </div>
              )}
            </div>
          )}

          {/* Highlights Tab */}
          {activeTab === 'highlights' && (
            <div className="animate-fade-up">
              {annotations.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 24px' }}>
                  <div style={{ fontSize: 40 }}>✨</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginTop: 12 }}>No highlights yet</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>Click "Analyze with AI" to auto-generate highlights</div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 14, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 4 }}>
                    {(Object.entries(TYPE_CONFIG) as [string, { color: string; border: string; label: string; emoji: string }][]).map(([type, config]) => {
                      const count = annotations.filter((a) => a.type === type).length;
                      return count > 0 ? (
                        <div key={type} style={{
                          padding: '5px 12px', borderRadius: 'var(--radius-pill)', flexShrink: 0,
                          background: config.color, border: `1px solid ${config.border}`,
                          fontSize: 11, fontWeight: 700, color: '#111',
                        }}>
                          {config.emoji} {count} {config.label.split(' ')[1]}
                        </div>
                      ) : null;
                    })}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {annotations.map((ann) => {
                      const cfg = TYPE_CONFIG[ann.type] || TYPE_CONFIG.highlight;
                      return (
                        <div key={ann.id} style={{
                          padding: '14px 16px',
                          background: cfg.color + '30',
                          border: `1px solid ${cfg.border}40`,
                          borderLeft: `4px solid ${cfg.border}`,
                          borderRadius: '0 12px 12px 0',
                          animation: 'fadeUp 0.3s ease both',
                        }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: cfg.border, marginBottom: 6, letterSpacing: '0.04em' }}>
                            {cfg.emoji} {cfg.label.toUpperCase()}
                          </div>
                          <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6 }}>
                            {ann.text}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Chat Tab */}
          {activeTab === 'chat' && (
            <div className="animate-fade-up">
              <div style={{
                height: 360, overflowY: 'auto', padding: '16px',
                background: 'var(--bg-surface)', border: '1px solid var(--border)',
                borderRadius: '16px 16px 0 0',
                display: 'flex', flexDirection: 'column', gap: 12,
              }}>
                {chatMsgs.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '20px 0', opacity: 0.8 }}>
                    <div style={{ fontSize: 32 }}>🤖</div>
                    <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 8, fontWeight: 600 }}>Ask me anything about this PDF!</div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>I can explain, quiz, summarize, and more</div>
                    {!data.settings.aiApiKey && (
                      <div style={{ marginTop: 12, padding: '10px', background: '#FEF3C7', borderRadius: 10, fontSize: 12, color: '#92400E' }}>
                        ⚠️ Add OpenRouter API key in Profile to enable AI chat
                      </div>
                    )}
                  </div>
                )}

                {chatMsgs.map((msg, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{
                      maxWidth: '88%', padding: '10px 14px',
                      borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      background: msg.role === 'user' ? 'var(--accent)' : 'var(--bg-base)',
                      color: msg.role === 'user' ? 'white' : 'var(--text-primary)',
                      fontSize: 13, lineHeight: 1.6,
                      border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                      animation: 'fadeUp 0.3s ease both',
                    }}>
                      {msg.content}
                      {msg.note && <div style={{ fontSize: 10, opacity: 0.6, marginTop: 4 }}>{msg.note}</div>}
                    </div>
                  </div>
                ))}

                {isChatLoading && (
                  <div style={{ display: 'flex', gap: 4, padding: '12px 16px', background: 'var(--bg-base)', borderRadius: 16, width: 'fit-content', border: '1px solid var(--border)' }}>
                    {[0, 1, 2].map((i) => (
                      <div key={i} style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)', animation: 'bounce-dot 1.2s ease infinite', animationDelay: `${i * 0.2}s` }} />
                    ))}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {chatMsgs.length === 0 && (
                <div style={{ padding: '10px 14px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderTop: 'none', display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
                  {QUICK_ASKS.map((q) => (
                    <button key={q} onClick={() => sendChat(q)}
                      style={{ padding: '6px 12px', borderRadius: 'var(--radius-pill)', flexShrink: 0, background: 'rgba(var(--accent-rgb),0.08)', border: '1px solid rgba(var(--accent-rgb),0.2)', color: 'var(--accent)', fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                      {q}
                    </button>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, padding: '12px 16px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderTop: 'none', borderRadius: '0 0 16px 16px' }}>
                <input
                  className="input"
                  placeholder="Ask anything about this PDF..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendChat(chatInput)}
                  style={{ flex: 1, borderRadius: 'var(--radius-pill)' }}
                  id="pdf-chat-input"
                />
                <button
                  onClick={() => sendChat(chatInput)}
                  disabled={isChatLoading || !chatInput.trim() || !data.settings.aiApiKey}
                  style={{
                    width: 40, height: 40, borderRadius: '50%',
                    background: isChatLoading || !chatInput.trim() || !data.settings.aiApiKey ? 'var(--border)' : 'var(--accent)',
                    border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    transition: 'all 0.2s ease',
                  }}
                  id="pdf-send-btn"
                >
                  <Send size={16} color="white" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes bounce-dot {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.5; }
          40% { transform: translateY(-6px); opacity: 1; }
        }
        @keyframes float-gentle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
}
