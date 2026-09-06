'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload, Bot, Loader2, Highlighter, BookOpen, ChevronDown,
  X, Download, ZoomIn, ZoomOut, FileText, Sparkles, Send,
  BookMarked, List, MessageSquare
} from 'lucide-react';
import { useApp } from '@/lib/app-context';

interface PDFAnnotation {
  id: string;
  text: string;
  type: 'highlight' | 'important' | 'definition' | 'question';
  pageNum: number;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

const TYPE_CONFIG = {
  highlight:  { color: '#FEF08A', border: '#EAB308', label: '✨ Key Point', emoji: '⭐' },
  important:  { color: '#FCA5A5', border: '#EF4444', label: '🔴 Important', emoji: '🔴' },
  definition: { color: '#86EFAC', border: '#22C55E', label: '📖 Definition', emoji: '📖' },
  question:   { color: '#BAE6FD', border: '#0EA5E9', label: '❓ Question',   emoji: '❓' },
};

export default function PDFPage() {
  const { data } = useApp();
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfText, setPdfText] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [annotations, setAnnotations] = useState<PDFAnnotation[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'view' | 'highlights' | 'chat'>('view');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMsgs, isChatLoading]);

  const extractPDFText = async (file: File): Promise<string> => {
    // Use PDF.js to extract text
    try {
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = '';
      for (let i = 1; i <= Math.min(pdf.numPages, 30); i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items.map((item: unknown) => (item as { str: string }).str).join(' ');
        fullText += `\n--- Page ${i} ---\n${pageText}`;
      }
      return fullText;
    } catch (err) {
      console.error('PDF extraction error:', err);
      return 'Could not extract text from this PDF. Try a text-based PDF.';
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file.type.includes('pdf')) return;
    setPdfFile(file);
    setPdfUrl(URL.createObjectURL(file));
    setIsExtracting(true);
    setAnnotations([]);
    setChatMsgs([]);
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
{
  "highlights": [{"text": "...", "type": "highlight|important|definition|question", "pageHint": "..."}]
}

PDF Content:
${pdfText.slice(0, 4000)}`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: data.settings.aiApiKey,
          model: data.settings.aiModel,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const d = await res.json();
      // Parse the JSON response
      try {
        const jsonMatch = d.content?.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const newAnnotations: PDFAnnotation[] = (parsed.highlights || []).slice(0, 20).map((h: { text: string; type: string }, i: number) => ({
            id: `ann-${i}`,
            text: h.text,
            type: h.type as PDFAnnotation['type'],
            pageNum: 1,
          }));
          setAnnotations(newAnnotations);
          setActiveTab('highlights');
          // Add welcome chat message
          setChatMsgs([{
            role: 'assistant',
            content: `📄 I've analyzed **"${pdfFile?.name}"** and found ${newAnnotations.length} key points!\n\nI've highlighted the most important content. You can now ask me anything about this document — concepts, explanations, exam questions, or summaries! 🎓`,
          }]);
        }
      } catch {
        // Try to extract plain text highlights
        setChatMsgs([{ role: 'assistant', content: d.content || 'Analysis complete! Ask me anything about the document.' }]);
        setActiveTab('chat');
      }
    } catch {
      setChatMsgs([{ role: 'assistant', content: '❌ Analysis failed. Please try again.' }]);
    }
    setIsAnalyzing(false);
  };

  const sendChat = async (msg: string) => {
    if (!msg.trim() || isChatLoading || !data.settings.aiApiKey) return;
    const userMsg = msg.trim();
    setChatInput('');
    setChatMsgs(prev => [...prev, { role: 'user', content: userMsg }]);
    setIsChatLoading(true);

    try {
      const context = pdfText
        ? `You are helping a student understand a PDF document. Here is the document content:\n${pdfText.slice(0, 3000)}\n\nStudent question: ${userMsg}`
        : userMsg;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: data.settings.aiApiKey,
          model: data.settings.aiModel,
          messages: [
            ...chatMsgs.slice(-6).map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: context },
          ],
          systemContext: 'You are an expert academic tutor helping a student understand PDF content. Be clear, structured, and use examples. Focus on exam-relevant content.',
        }),
      });
      const d = await res.json();
      setChatMsgs(prev => [...prev, { role: 'assistant', content: d.content || d.error || 'No response.' }]);
    } catch {
      setChatMsgs(prev => [...prev, { role: 'assistant', content: '❌ Connection error. Try again.' }]);
    }
    setIsChatLoading(false);
  };

  const QUICK_ASKS = [
    'Summarize this document',
    'What are the key formulas?',
    'Create a 5-question quiz',
    'Explain the main concept simply',
    'What will come in the exam?',
  ];

  return (
    <div className="screen">
      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
          PDF Study Helper
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
          Upload any PDF — AI will analyze and help you learn faster
        </p>
      </div>

      {/* Upload zone */}
      {!pdfFile ? (
        <div
          ref={dropRef}
          onDrop={handleDrop}
          onDragOver={e => e.preventDefault()}
          onClick={() => fileInputRef.current?.click()}
          className="animate-fade-up"
          style={{
            border: '2px dashed var(--accent)',
            borderRadius: 'var(--radius-xl)',
            padding: '48px 24px',
            textAlign: 'center',
            cursor: 'pointer',
            background: 'var(--accent-light)',
            transition: 'all 0.2s ease',
            marginBottom: 24,
          }}
        >
          <div style={{ fontSize: 52, marginBottom: 16 }}>📄</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent)', marginBottom: 8 }}>
            Drop PDF here or tap to upload
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>
            Lecture notes, textbook chapters, assignments — any PDF
          </div>
          <input ref={fileInputRef} type="file" accept=".pdf" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); }} />
        </div>
      ) : (
        <>
          {/* File info bar */}
          <div className="animate-fade-up" style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px',
            background: 'var(--bg-surface)', border: '1px solid var(--accent)30',
            borderRadius: 'var(--radius-md)', marginBottom: 16,
          }}>
            <FileText size={22} color="var(--accent)" style={{ flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {pdfFile.name}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                {isExtracting ? '⏳ Extracting text...' : `${(pdfFile.size / 1024).toFixed(0)} KB · ${pdfText.split('Page').length - 1} pages extracted`}
              </div>
            </div>
            <button
              onClick={() => { setPdfFile(null); setPdfUrl(null); setPdfText(''); setAnnotations([]); setChatMsgs([]); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}
            >
              <X size={18} />
            </button>
          </div>

          {/* AI Analyze button */}
          {!isExtracting && pdfText && annotations.length === 0 && (
            <button
              onClick={analyzeWithAI}
              disabled={isAnalyzing || !data.settings.aiApiKey}
              className="btn-primary animate-fade-up"
              style={{ width: '100%', justifyContent: 'center', marginBottom: 20, padding: '16px', fontSize: 16, borderRadius: 'var(--radius-md)' }}
              id="analyze-pdf-btn"
            >
              {isAnalyzing ? (
                <><Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} /> Analyzing PDF...</>
              ) : (
                <><Sparkles size={20} /> 🤖 Analyze with AI & Highlight Key Points</>
              )}
            </button>
          )}

          {!data.settings.aiApiKey && (
            <div style={{ padding: '12px 16px', background: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: 12, marginBottom: 16, fontSize: 13, color: '#92400E' }}>
              ⚠️ Add your OpenRouter API key in <strong>Profile → AI Assistant</strong> to enable AI analysis.
            </div>
          )}

          {/* Tabs */}
          <div className="animate-fade-up" style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
            {[
              { id: 'view',       label: 'View PDF',    icon: '📄' },
              { id: 'highlights', label: `Highlights (${annotations.length})`, icon: '✨' },
              { id: 'chat',       label: 'Ask AI',       icon: '🤖' },
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id as 'view' | 'highlights' | 'chat')}
                style={{
                  flex: 1, padding: '10px 6px', borderRadius: 'var(--radius-md)', fontSize: 11, fontWeight: 700, cursor: 'pointer',
                  border: `1.5px solid ${activeTab === tab.id ? 'var(--accent)' : 'var(--border)'}`,
                  background: activeTab === tab.id ? 'var(--accent)' : 'var(--bg-surface)',
                  color: activeTab === tab.id ? 'white' : 'var(--text-secondary)',
                }}>
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>

          {/* PDF Viewer */}
          {activeTab === 'view' && pdfUrl && (
            <div className="animate-fade-up" style={{
              border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)',
              overflow: 'hidden', height: 500,
            }}>
              <iframe
                src={pdfUrl}
                style={{ width: '100%', height: '100%', border: 'none' }}
                title="PDF Viewer"
              />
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
                  {/* Summary by type */}
                  <div style={{ display: 'flex', gap: 8, marginBottom: 16, overflowX: 'auto', scrollbarWidth: 'none' }}>
                    {(Object.entries(TYPE_CONFIG) as [string, { color: string; border: string; label: string; emoji: string }][]).map(([type, config]) => {
                      const count = annotations.filter(a => a.type === type).length;
                      return count > 0 ? (
                        <div key={type} style={{
                          padding: '6px 14px', borderRadius: 'var(--radius-pill)', flexShrink: 0,
                          background: config.color, border: `1px solid ${config.border}`,
                          fontSize: 11, fontWeight: 700, color: '#111',
                        }}>
                          {config.emoji} {count} {config.label.split(' ')[1]}
                        </div>
                      ) : null;
                    })}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {annotations.map(ann => {
                      const cfg = TYPE_CONFIG[ann.type] || TYPE_CONFIG.highlight;
                      return (
                        <div key={ann.id} style={{
                          padding: '14px 16px',
                          background: cfg.color + '30',
                          border: `1px solid ${cfg.border}40`,
                          borderLeft: `4px solid ${cfg.border}`,
                          borderRadius: '0 12px 12px 0',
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
              {/* Chat messages */}
              <div style={{
                height: 380, overflowY: 'auto', padding: '16px',
                background: 'var(--bg-surface)', border: '1px solid var(--border)',
                borderRadius: '16px 16px 0 0',
                display: 'flex', flexDirection: 'column', gap: 12,
              }}>
                {chatMsgs.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '24px', opacity: 0.7 }}>
                    <div style={{ fontSize: 32 }}>🤖</div>
                    <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 8, fontWeight: 600 }}>
                      Ask me anything about this PDF!
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>
                      I can explain concepts, quiz you, summarize sections, and more
                    </div>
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
                    }}>
                      {msg.content}
                    </div>
                  </div>
                ))}

                {isChatLoading && (
                  <div style={{ display: 'flex', gap: 4, padding: '10px 16px', background: 'var(--bg-base)', borderRadius: 16, width: 'fit-content', border: '1px solid var(--border)' }}>
                    {[0, 1, 2].map(i => (
                      <div key={i} style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)', animation: 'bounce 1s ease infinite', animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Quick asks */}
              {chatMsgs.length === 0 && (
                <div style={{ padding: '10px 16px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderTop: 'none', display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
                  {QUICK_ASKS.map(q => (
                    <button key={q} onClick={() => sendChat(q)}
                      style={{ padding: '6px 12px', borderRadius: 'var(--radius-pill)', flexShrink: 0, background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-secondary)', fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {/* Input */}
              <div style={{ display: 'flex', gap: 8, padding: '12px 16px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderTop: 'none', borderRadius: '0 0 16px 16px' }}>
                <input
                  className="input"
                  placeholder="Ask anything about this PDF..."
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendChat(chatInput)}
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
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
}
