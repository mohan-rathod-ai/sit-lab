'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Globe, Sparkles, Bot, ChevronDown, Link as LinkIcon, Loader2, RotateCcw } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { sendAIMessage, fetchAndSummarizeURL, type AIMessage } from '@/lib/ai-client';
import {
  searchFaculty,
  getCurrentFacultyStatus,
  generateAvailabilityAnswer,
  getFacultyBySubject,
  getFacultyFreeBetween,
  STATUS_CONFIG,
} from '@/lib/faculty-engine';
import { FACULTY_PROFILES, FACULTY_BY_ID } from '@/lib/faculty-data';

/**
 * Faculty timetable interceptor.
 * Returns a structured answer if the query is about faculty availability/schedule.
 * Returns null if this is a general question (pass to LLM).
 */
function interceptFacultyQuery(text: string): string | null {
  const q = text.toLowerCase();

  // Patterns: "is [name] free", "is [name] available", "when can I meet [name]"
  // "what classes does [name] take", "who teaches [subject]", "free between"
  const isFacultyQuery =
    /\b(free|available|busy|class|schedule|meet|timetable|when|lecture|lab)\b/.test(q) &&
    (
      FACULTY_PROFILES.some(f => q.includes(f.name.toLowerCase().split(' ').slice(-1)[0]) || q.includes(f.name.toLowerCase().split(' ')[1]?.toLowerCase() ?? '')) ||
      /who teaches|teaches who|faculty for|professor for|sir|madam|ma'am/.test(q) ||
      /free between|free from|free at|free now/.test(q) ||
      /all faculty|which faculty|lecturers? (free|available|busy)/.test(q)
    );

  if (!isFacultyQuery) return null;

  // "is [faculty] free now" or "is [faculty] free today"
  const isFreeNowMatch = q.match(/is\s+(.+?)\s+(free|available|busy)/);
  if (isFreeNowMatch) {
    const nameQuery = isFreeNowMatch[1].trim();
    const results = searchFaculty(nameQuery, false);
    if (results.length > 0) {
      const faculty = results[0].faculty;
      return generateAvailabilityAnswer(faculty.id);
    }
  }

  // "when can I meet [name]"
  const meetMatch = q.match(/meet\s+(.+?)(?:\?|$|today|tomorrow)/);
  if (meetMatch) {
    const nameQuery = meetMatch[1].trim();
    const results = searchFaculty(nameQuery, false);
    if (results.length > 0) {
      return generateAvailabilityAnswer(results[0].faculty.id);
    }
  }

  // "who teaches [subject]"
  const teachesMatch = q.match(/who teaches\s+(.+?)(?:\?|$)/);
  if (teachesMatch) {
    const subjectQuery = teachesMatch[1].trim();
    const faculty = getFacultyBySubject(subjectQuery);
    if (faculty.length > 0) {
      return faculty
        .map(f => {
          const status = getCurrentFacultyStatus(f.id);
          return `**${f.name}** (${f.department})\n${STATUS_CONFIG[status.currentStatus].emoji} ${status.statusLabel}`;
        })
        .join('\n\n');
    }
    return `No faculty found for subject "${subjectQuery}" in the current official records (Section M only).`;
  }

  // "[name]'s schedule" or "[name] timetable"
  const scheduleMatch = q.match(/(.+?)(?:'s|s)\s+(schedule|timetable|classes)/);
  if (scheduleMatch) {
    const nameQuery = scheduleMatch[1].trim();
    const results = searchFaculty(nameQuery, false);
    if (results.length > 0) {
      return generateAvailabilityAnswer(results[0].faculty.id);
    }
  }

  // Generic name lookup
  for (const f of FACULTY_PROFILES) {
    const parts = f.name.toLowerCase().split(' ');
    if (parts.some(p => p.length > 3 && q.includes(p))) {
      return generateAvailabilityAnswer(f.id);
    }
  }

  // "free now" / "who is free"
  if (/who is free|free now|free faculty|available faculty/.test(q)) {
    const now = new Date();
    const day = now.getDay();
    const timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const freeList = FACULTY_PROFILES.filter(f => {
      try { return getCurrentFacultyStatus(f.id).currentStatus === 'FREE'; } catch { return false; }
    });
    if (freeList.length === 0) {
      return '🟡 No faculty appear scheduled as free at this moment according to the timetable.';
    }
    return `**Faculty scheduled as free now (${timeStr} IST):**\n\n` +
      freeList.map(f => `🟢 ${f.name}`).join('\n') +
      '\n\n_Scheduled availability only — not physical location. Source: Official Timetable._';
  }

  return null;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  note?: string;
  modelUsed?: string;
}

interface ConfettiPiece {
  id: number;
  x: number;
  color: string;
  animIndex: number;
  size: number;
  shape: 'circle' | 'rect' | 'star';
}

const CONFETTI_COLORS = ['#7C3AED', '#A855F7', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#EF4444'];

const QUICK_PROMPTS = [
  '🧑‍🏫 Is Dr. Poornima free now?',
  '📚 Who teaches Operating Systems?',
  '🕐 When can I meet Dr. Pramodh?',
  '📅 What should I study today?',
  '🧠 Explain Data Structures',
  '🎯 Tips for exam prep',
];

function ConfettiParticle({ piece }: { piece: ConfettiPiece }) {
  const animNames = ['confetti-1', 'confetti-2', 'confetti-3', 'confetti-4', 'confetti-5'];
  return (
    <div
      style={{
        position: 'absolute',
        left: piece.x + '%',
        bottom: '50%',
        width: piece.shape === 'rect' ? piece.size * 1.5 : piece.size,
        height: piece.size,
        borderRadius: piece.shape === 'circle' ? '50%' : piece.shape === 'rect' ? 3 : '50%',
        background: piece.color,
        animation: `${animNames[piece.animIndex]} 0.8s ease-out forwards`,
        pointerEvents: 'none',
        zIndex: 999,
      }}
    />
  );
}

export function FloatingAIBot() {
  const { data } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'chat' | 'browser'>('chat');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [browserUrl, setBrowserUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);
  const [botCelebrating, setBotCelebrating] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const confettiIdRef = useRef(0);

  const apiKey = data?.settings?.aiApiKey || '';
  const aiModel = data?.settings?.aiModel || 'meta-llama/llama-3.2-3b-instruct:free';

  useEffect(() => {
    if (isOpen) {
      setDrawerVisible(true);
      setTimeout(() => inputRef.current?.focus(), 400);
    } else {
      setDrawerVisible(false);
    }
  }, [isOpen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const spawnConfetti = useCallback(() => {
    const pieces: ConfettiPiece[] = Array.from({ length: 16 }, (_, i) => ({
      id: confettiIdRef.current++,
      x: 10 + Math.random() * 80,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      animIndex: Math.floor(Math.random() * 5),
      size: 6 + Math.random() * 8,
      shape: (['circle', 'rect', 'star'] as const)[Math.floor(Math.random() * 3)],
    }));
    setConfetti(pieces);
    setBotCelebrating(true);
    setTimeout(() => {
      setConfetti([]);
      setBotCelebrating(false);
    }, 900);
  }, []);

  const sendMessage = useCallback(async (msg?: string) => {
    const userText = (msg || input).trim();
    if (!userText || isLoading) return;
    setInput('');

    const userMsg: ChatMsg = { role: 'user', content: userText };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    // ── Faculty Timetable Interceptor ──────────────────────────────────────────
    // Answer faculty/timetable questions from structured data (no LLM needed).
    // This is more accurate and works even without an API key.
    const timetableAnswer = interceptFacultyQuery(userText);
    if (timetableAnswer) {
      const assistantMsg: ChatMsg = {
        role: 'assistant',
        content: timetableAnswer,
        note: '📊 Answered from official timetable data — no AI required',
        modelUsed: 'timetable-engine',
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setIsLoading(false);
      spawnConfetti();
      return;
    }
    // ── End Interceptor ────────────────────────────────────────────────────────

    const historyForAI: AIMessage[] = messages
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    const result = await sendAIMessage(apiKey, aiModel, [...historyForAI, { role: 'user', content: userText }]);

    const assistantMsg: ChatMsg = {
      role: 'assistant',
      content: result.content || result.error || '❌ No response received.',
      note: result.note,
      modelUsed: result.modelUsed,
    };
    setMessages((prev) => [...prev, assistantMsg]);
    setIsLoading(false);

    if (result.content) spawnConfetti();
  }, [input, isLoading, messages, apiKey, aiModel, spawnConfetti]);

  const fetchURL = useCallback(async () => {
    const url = browserUrl.trim();
    if (!url || isLoading) return;
    if (!url.startsWith('http')) {
      setBrowserUrl('https://' + url);
      return;
    }
    setIsLoading(true);
    const userMsg: ChatMsg = { role: 'user', content: `🌐 Fetching and summarizing: ${url}` };
    setMessages((prev) => [...prev, userMsg]);
    setMode('chat');

    const result = await fetchAndSummarizeURL(url, apiKey, aiModel);
    const assistantMsg: ChatMsg = {
      role: 'assistant',
      content: result.content || result.error || '❌ Could not fetch that page.',
      note: result.note,
      modelUsed: result.modelUsed,
    };
    setMessages((prev) => [...prev, assistantMsg]);
    setIsLoading(false);
    setBrowserUrl('');
    if (result.content) spawnConfetti();
  }, [browserUrl, isLoading, apiKey, aiModel, spawnConfetti]);

  const clearChat = () => setMessages([]);

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <>
      {/* ── Floating Button ── */}
      <div
        className="floating-ai-btn"
        style={{
          position: 'fixed',
          bottom: 'calc(var(--nav-height) + 16px)',
          right: 20,
          zIndex: 45,
        }}
      >
        {/* Ripple rings */}
        {!isOpen && (
          <>
            <div style={{
              position: 'absolute',
              inset: -8,
              borderRadius: '50%',
              border: '2px solid rgba(var(--accent-rgb), 0.4)',
              animation: 'ripple 2.5s ease-out infinite',
              willChange: 'transform, opacity',
              pointerEvents: 'none',
            }} />
            <div style={{
              position: 'absolute',
              inset: -4,
              borderRadius: '50%',
              border: '1.5px solid rgba(var(--accent-rgb), 0.3)',
              animation: 'ripple 2.5s ease-out infinite',
              animationDelay: '0.7s',
              willChange: 'transform, opacity',
              pointerEvents: 'none',
            }} />
          </>
        )}

        <button
          onClick={() => setIsOpen((o) => !o)}
          aria-label="Open AI Assistant"
          style={{
            width: 64,
            height: 64,
            borderRadius: '50%',
            background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 68%, #1341B3 100%)',
            border: '3px solid #FFFFFF',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            overflow: 'visible',
            boxShadow: '0 12px 28px rgba(29, 92, 229, 0.45), 0 2px 8px rgba(15, 38, 102, 0.2)',
            transition: 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.3s ease',
            transform: isOpen ? 'scale(0.92)' : 'scale(1)',
            animation: isOpen ? 'none' : botCelebrating ? 'celebrate 0.6s ease' : 'float 4s ease-in-out infinite',
            willChange: 'transform',
            position: 'relative',
          }}
        >
          {/* Confetti */}
          {confetti.map((p) => <ConfettiParticle key={p.id} piece={p} />)}

          {isOpen ? (
            <span style={{ alignSelf: 'center', display: 'flex' }}>
              <X size={24} color="white" strokeWidth={2.5} />
            </span>
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src="/characters/ai-buddy.webp"
              alt="ClassFlow AI Buddy"
              draggable={false}
              style={{
                width: 66,
                height: 66,
                objectFit: 'contain',
                marginBottom: -2,
                filter: 'drop-shadow(0 6px 8px rgba(9, 28, 86, 0.28))',
                pointerEvents: 'none',
              }}
            />
          )}

          {/* Unread / Active dot */}
          {!isOpen && (
            <div style={{
              position: 'absolute',
              top: 2,
              right: 2,
              width: 13,
              height: 13,
              borderRadius: '50%',
              background: messages.length > 0 ? '#FACC15' : '#22C55E',
              border: '2px solid white',
              boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
            }} />
          )}
        </button>
      </div>

      {/* ── Chat Drawer ── */}
      {drawerVisible && (
        <>
          {/* Backdrop */}
          <div
            onClick={handleClose}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              zIndex: 46,
              animation: 'fadeIn 0.2s ease',
              backdropFilter: 'blur(4px)',
            }}
          />

          {/* Drawer */}
          <div
            style={{
              position: 'fixed',
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 47,
              background: 'var(--bg-surface)',
              borderRadius: '24px 24px 0 0',
              maxHeight: '88vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 -8px 40px rgba(0,0,0,0.3)',
              animation: isOpen ? 'slideUp 0.4s cubic-bezier(0.22, 1, 0.36, 1)' : 'slideDown 0.3s ease',
            }}
          >
            {/* Drag handle */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
            </div>

            {/* Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '8px 20px 14px',
              borderBottom: '1px solid var(--border)',
            }}>
              <div style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--accent), #A855F7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 22,
                boxShadow: '0 4px 16px rgba(var(--accent-rgb), 0.4)',
                animation: 'float-gentle 3s ease-in-out infinite',
                flexShrink: 0,
              }}>
                🤖
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)' }}>
                  ClassFlow AI
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10B981', display: 'inline-block' }} />
                  {apiKey ? 'Ready to help · Browser & Chat' : 'Set API key in Profile'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {messages.length > 0 && (
                  <button onClick={clearChat} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 6, borderRadius: 8, display: 'flex', alignItems: 'center' }}>
                    <RotateCcw size={16} />
                  </button>
                )}
                <button onClick={handleClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 6, borderRadius: 8, display: 'flex', alignItems: 'center' }}>
                  <ChevronDown size={20} />
                </button>
              </div>
            </div>

            {/* Mode Tabs */}
            <div style={{ display: 'flex', gap: 6, padding: '12px 20px 0' }}>
              {[
                { id: 'chat', icon: <Bot size={14} />, label: 'AI Chat' },
                { id: 'browser', icon: <Globe size={14} />, label: 'Browse & Extract' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setMode(tab.id as 'chat' | 'browser')}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '8px',
                    borderRadius: 10,
                    border: `1.5px solid ${mode === tab.id ? 'var(--accent)' : 'var(--border)'}`,
                    background: mode === tab.id ? 'rgba(var(--accent-rgb), 0.12)' : 'transparent',
                    color: mode === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            {/* Browser Mode */}
            {mode === 'browser' && (
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 8, fontWeight: 600 }}>
                  🌐 Enter a URL — AI will fetch and summarize the page
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'var(--bg-base)', borderRadius: 12, border: '1.5px solid var(--border)' }}>
                    <LinkIcon size={14} color="var(--text-tertiary)" />
                    <input
                      type="url"
                      placeholder="https://example.com/notes..."
                      value={browserUrl}
                      onChange={(e) => setBrowserUrl(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchURL()}
                      style={{ flex: 1, background: 'none', border: 'none', outline: 'none', fontSize: 13, color: 'var(--text-primary)', fontFamily: 'Inter, sans-serif' }}
                    />
                  </div>
                  <button
                    onClick={fetchURL}
                    disabled={isLoading || !browserUrl.trim()}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: isLoading || !browserUrl.trim() ? 'var(--border)' : 'var(--accent)',
                      border: 'none',
                      cursor: isLoading || !browserUrl.trim() ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {isLoading ? <Loader2 size={16} color="white" style={{ animation: 'spin 1s linear infinite' }} /> : <Globe size={16} color="white" />}
                  </button>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6 }}>
                  Works with Wikipedia, study notes, docs, articles, and more
                </div>
              </div>
            )}

            {/* Messages */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              minHeight: 120,
            }}>
              {messages.length === 0 && (
                <div style={{ textAlign: 'center', paddingTop: 4 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/characters/ai-buddy.webp"
                    alt="ClassFlow Buddy"
                    style={{
                      width: 116,
                      height: 116,
                      objectFit: 'contain',
                      margin: '0 auto 6px',
                      display: 'block',
                      filter: 'drop-shadow(0 12px 18px rgba(29, 92, 229, 0.22))',
                      animation: 'float 3.5s ease-in-out infinite',
                    }}
                  />
                  <div className="font-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                    Hey {data?.settings?.name?.split(' ')[0] || 'there'}! Ready to study?
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginBottom: 16 }}>
                    Ask about faculty slots, subjects, study plans, or paste a link!
                  </div>
                  {!apiKey && (
                    <div style={{ padding: '10px 14px', background: '#FEF3C7', borderRadius: 14, fontSize: 12, color: '#92400E', marginBottom: 12 }}>
                      Set your OpenRouter API key in <strong>Profile → AI Assistant</strong> for full AI answers
                    </div>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                    {QUICK_PROMPTS.map((p) => (
                      <button
                        key={p}
                        onClick={() => sendMessage(p)}
                        style={{
                          padding: '7px 13px',
                          borderRadius: 'var(--radius-pill)',
                          background: 'var(--bg-elevated)',
                          border: '1.5px solid var(--border)',
                          color: 'var(--accent)',
                          fontSize: 11.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', gap: 8, alignItems: 'flex-end' }}>
                  {msg.role === 'assistant' && (
                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(145deg, #60A5FA, #1D5CE5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden', flexShrink: 0, border: '1.5px solid #fff' }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/characters/ai-buddy.webp" alt="" style={{ width: 30, height: 30, objectFit: 'contain' }} />
                    </div>
                  )}
                  <div style={{ maxWidth: '82%', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{
                      padding: '11px 15px',
                      borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                      background: msg.role === 'user'
                        ? 'linear-gradient(135deg, #2D74FF, #1D5CE5)'
                        : 'var(--bg-base)',
                      color: msg.role === 'user' ? 'white' : 'var(--text-primary)',
                      fontSize: 13.5,
                      lineHeight: 1.55,
                      border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      boxShadow: msg.role === 'user' ? '0 6px 18px rgba(29, 92, 229, 0.28)' : 'var(--shadow-sm)',
                      animation: 'fadeUp 0.3s ease both',
                    }}>
                      {msg.content}
                    </div>
                    {msg.note && (
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', paddingLeft: 4 }}>{msg.note}</div>
                    )}
                  </div>
                </div>
              ))}

              {isLoading && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(145deg, #60A5FA, #1D5CE5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden', border: '1.5px solid #fff' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/characters/ai-buddy.webp" alt="" style={{ width: 30, height: 30, objectFit: 'contain' }} />
                  </div>
                  <div style={{
                    display: 'flex',
                    gap: 5,
                    padding: '12px 16px',
                    background: 'var(--bg-base)',
                    borderRadius: '18px 18px 18px 4px',
                    border: '1px solid var(--border)',
                    alignItems: 'center',
                  }}>
                    {[0, 1, 2].map((i) => (
                      <div key={i} style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: 'var(--accent)',
                        animation: `bounce-dot 1.2s ease-in-out infinite`,
                        animationDelay: `${i * 0.2}s`,
                        opacity: 0.7,
                      }} />
                    ))}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Input */}
            <div style={{
              padding: '12px 20px',
              paddingBottom: 'calc(12px + env(safe-area-inset-bottom))',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: 10,
              alignItems: 'center',
              background: 'var(--bg-surface)',
            }}>
              {/* Sparkle */}
              <div style={{ flexShrink: 0 }}>
                <Sparkles size={16} color="var(--accent)" style={{ opacity: 0.75 }} />
              </div>

              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                placeholder="Ask anything..."
                style={{
                  flex: 1,
                  background: 'var(--bg-base)',
                  border: '1.5px solid var(--border)',
                  borderRadius: 'var(--radius-pill)',
                  padding: '10px 16px',
                  fontSize: 14,
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                }}
                onFocus={(e) => { e.target.style.borderColor = 'var(--accent)'; }}
                onBlur={(e) => { e.target.style.borderColor = 'var(--border)'; }}
              />

              <button
                onClick={() => sendMessage()}
                disabled={isLoading || !input.trim()}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: isLoading || !input.trim()
                    ? 'var(--border)'
                    : 'linear-gradient(135deg, #2D74FF, #1D5CE5)',
                  border: 'none',
                  cursor: isLoading || !input.trim() ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  transition: 'all 0.2s ease',
                  boxShadow: isLoading || !input.trim() ? 'none' : '0 6px 18px rgba(29, 92, 229, 0.35)',
                }}
              >
                {isLoading
                  ? <Loader2 size={18} color="var(--text-tertiary)" style={{ animation: 'spin 1s linear infinite' }} />
                  : <Send size={18} color="white" />
                }
              </button>
            </div>
          </div>
        </>
      )}

      <style>{`
        @keyframes bounce-dot {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.5; }
          40% { transform: translateY(-6px); opacity: 1; }
        }
        @keyframes ping {
          75%, 100% { transform: scale(2); opacity: 0; }
        }
      `}</style>
    </>
  );
}
