'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  X,
  Send,
  Globe,
  Bot,
  ChevronDown,
  Link as LinkIcon,
  Loader2,
  RotateCcw,
  Square,
  PanelLeft,
  PanelRight,
  Minimize2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import {
  sendAIMessage,
  fetchAndSummarizeURL,
  checkServerAIStatus,
  type AIMessage,
} from '@/lib/ai-client';
import {
  searchFaculty,
  getCurrentFacultyStatus,
  generateAvailabilityAnswer,
  getFacultyBySubject,
  STATUS_CONFIG,
} from '@/lib/faculty-engine';
import { FACULTY_PROFILES } from '@/lib/faculty-data';
import { SUBJECTS } from '@/lib/timetable-data';
import { getTodayClasses } from '@/lib/time-utils';

/**
 * Faculty timetable interceptor (answers locally from verified Section M data).
 */
function interceptFacultyQuery(text: string): string | null {
  const q = text.toLowerCase();

  const isFacultyQuery =
    /\b(free|available|busy|class|schedule|meet|timetable|when|lecture|lab)\b/.test(q) &&
    (FACULTY_PROFILES.some(
      (f) =>
        q.includes(f.name.toLowerCase().split(' ').slice(-1)[0]) ||
        (f.name.toLowerCase().split(' ')[1]?.toLowerCase() &&
          q.includes(f.name.toLowerCase().split(' ')[1].toLowerCase()))
    ) ||
      /who teaches|teaches who|faculty for|professor for|sir|madam|ma'am/.test(q) ||
      /free between|free from|free at|free now/.test(q) ||
      /all faculty|which faculty|lecturers? (free|available|busy)/.test(q));

  if (!isFacultyQuery) return null;

  const isFreeNowMatch = q.match(/is\s+(.+?)\s+(free|available|busy)/);
  if (isFreeNowMatch) {
    const results = searchFaculty(isFreeNowMatch[1].trim(), false);
    if (results.length > 0) return generateAvailabilityAnswer(results[0].faculty.id);
  }

  const meetMatch = q.match(/meet\s+(.+?)(?:\?|$|today|tomorrow)/);
  if (meetMatch) {
    const results = searchFaculty(meetMatch[1].trim(), false);
    if (results.length > 0) return generateAvailabilityAnswer(results[0].faculty.id);
  }

  const teachesMatch = q.match(/who teaches\s+(.+?)(?:\?|$)/);
  if (teachesMatch) {
    const subjectQuery = teachesMatch[1].trim();
    const faculty = getFacultyBySubject(subjectQuery);
    if (faculty.length > 0) {
      return faculty
        .map((f) => {
          const status = getCurrentFacultyStatus(f.id);
          return `${f.name} (${f.department})\n${STATUS_CONFIG[status.currentStatus].emoji} ${status.statusLabel}`;
        })
        .join('\n\n');
    }
    return `No faculty found for "${subjectQuery}" in the current Section M records.`;
  }

  const scheduleMatch = q.match(/(.+?)(?:'s|s)\s+(schedule|timetable|classes)/);
  if (scheduleMatch) {
    const results = searchFaculty(scheduleMatch[1].trim(), false);
    if (results.length > 0) return generateAvailabilityAnswer(results[0].faculty.id);
  }

  for (const f of FACULTY_PROFILES) {
    const parts = f.name.toLowerCase().split(' ');
    if (parts.some((p) => p.length > 3 && q.includes(p))) {
      return generateAvailabilityAnswer(f.id);
    }
  }

  if (/who is free|free now|free faculty|available faculty/.test(q)) {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const freeList = FACULTY_PROFILES.filter((f) => {
      try {
        return getCurrentFacultyStatus(f.id).currentStatus === 'FREE';
      } catch {
        return false;
      }
    });
    if (freeList.length === 0) {
      return 'No faculty appear scheduled as free right now according to the official timetable.';
    }
    return (
      `Faculty scheduled as free now (${timeStr} IST):\n\n` +
      freeList.map((f) => `• ${f.name}`).join('\n') +
      '\n\nScheduled availability only — not physical location.'
    );
  }

  return null;
}

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  note?: string;
  isError?: boolean;
  retryPrompt?: string;
  streaming?: boolean;
}

const QUICK_PROMPTS = [
  'Is Dr. Poornima free now?',
  'Plan my study for today',
  'Summarize my pending tasks',
  'Upcoming exam revision tips',
];

export function FloatingAIBot() {
  const { data, updateSettings } = useApp();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'chat' | 'browser'>('chat');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [browserUrl, setBrowserUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [serverKeyReady, setServerKeyReady] = useState<boolean | null>(null);
  const [inputFocused, setInputFocused] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const isHiddenRoute =
    Boolean(pathname?.startsWith('/profile')) ||
    Boolean(pathname?.startsWith('/welcome')) ||
    Boolean(pathname?.startsWith('/buddy')) ||
    Boolean(pathname?.startsWith('/admin'));

  const apiKey = data?.settings?.aiApiKey || '';
  const aiModel = data?.settings?.aiModel || 'meta-llama/llama-3.2-3b-instruct:free';
  const position = data?.settings?.aiBotPosition || 'right';
  const aiConfigured = Boolean(apiKey.trim()) || serverKeyReady === true;

  // Hide trigger automatically while editing form fields or when a modal dialog is open
  useEffect(() => {
    const isEditable = (el: Element | null) => {
      if (!el) return false;
      const tag = el.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
      return (el as HTMLElement).isContentEditable;
    };

    const handleFocusIn = (e: FocusEvent) => {
      setInputFocused(isEditable(e.target as Element));
    };
    const handleFocusOut = () => {
      setTimeout(() => {
        setInputFocused(isEditable(document.activeElement));
      }, 60);
    };

    const checkDialogs = () => {
      const hasDialog = Boolean(
        document.querySelector('.modal-overlay, [role="dialog"]')
      );
      setDialogOpen(hasDialog);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    checkDialogs();

    const observer = new MutationObserver(checkDialogs);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (isHiddenRoute && isOpen) {
      setIsOpen(false);
    }
  }, [isHiddenRoute, isOpen]);

  useEffect(() => {
    let active = true;
    checkServerAIStatus().then((ready) => {
      if (active) setServerKeyReady(ready);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [isOpen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Build concise context from live student records for context-aware replies
  const studentContext = useMemo(() => {
    const todayClasses = getTodayClasses(data.timetable)
      .slice(0, 6)
      .map((c) => `${c.startTime} ${SUBJECTS[c.subjectId]?.shortName ?? c.subjectId} (${c.room || SUBJECTS[c.subjectId]?.room || 'TBA'})`)
      .join(', ');
    const pendingTasks = data.tasks
      .filter((t) => t.status === 'pending')
      .slice(0, 6)
      .map((t) => `${t.title}${t.dueDate ? ` due ${t.dueDate}` : ''}`)
      .join('; ');
    const upcomingExams = data.exams
      .filter((e) => new Date(e.date) >= new Date())
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 4)
      .map((e) => `${e.title} on ${e.date}`)
      .join('; ');
    const subjects = Object.values(SUBJECTS)
      .slice(0, 8)
      .map((s) => `${s.code}: ${s.name}`)
      .join(', ');
    const pinnedNotes = data.notes
      .filter((n) => n.isPinned)
      .slice(0, 3)
      .map((n) => n.title)
      .join(', ');

    return [
      `Student: ${data.settings.name || 'Student'}, Sem ${data.settings.semester || '—'} ${data.settings.department || ''}, Section ${data.settings.section || '—'}.`,
      subjects ? `Subjects: ${subjects}.` : '',
      todayClasses ? `Today's classes: ${todayClasses}.` : 'Today has no scheduled classes.',
      pendingTasks ? `Pending tasks: ${pendingTasks}.` : 'No pending tasks.',
      upcomingExams ? `Upcoming exams/deadlines: ${upcomingExams}.` : '',
      pinnedNotes ? `Pinned notes: ${pinnedNotes}.` : '',
      'Be concise, helpful, practical, and formatted in clean plain text.',
    ]
      .filter(Boolean)
      .join(' ');
  }, [data]);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
  }, []);

  const sendMessage = useCallback(
    async (overridePrompt?: string) => {
      const userText = (overridePrompt ?? input).trim();
      if (!userText || isLoading) return;
      if (!overridePrompt) setInput('');

      const userMsg: ChatMsg = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: userText,
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);

      const timetableAnswer = interceptFacultyQuery(userText);
      if (timetableAnswer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content: timetableAnswer,
            note: 'From official timetable records',
          },
        ]);
        setIsLoading(false);
        return;
      }

      const historyForAI: AIMessage[] = [
        ...messages
          .filter((m) => !m.isError)
          .slice(-8)
          .map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: userText },
      ];

      const assistantId = `a_${Date.now() + 1}`;
      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: 'assistant', content: '', streaming: true },
      ]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await sendAIMessage(apiKey, aiModel, historyForAI, studentContext, {
          stream: true,
          signal: controller.signal,
          onChunk: (partial) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m))
            );
          },
        });

        if (result.error) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: result.error || 'Could not reach the AI service.',
                    isError: true,
                    streaming: false,
                    retryPrompt: userText,
                  }
                : m
            )
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: result.content || 'No response received.',
                    note: result.note,
                    streaming: false,
                  }
                : m
            )
          );
        }
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        if (aborted) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: m.content || 'Stopped.',
                    streaming: false,
                    note: m.content ? 'Generation stopped' : undefined,
                  }
                : m
            )
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: 'Connection interrupted. Please try again.',
                    isError: true,
                    streaming: false,
                    retryPrompt: userText,
                  }
                : m
            )
          );
        }
      } finally {
        abortRef.current = null;
        setIsLoading(false);
      }
    },
    [input, isLoading, messages, apiKey, aiModel, studentContext]
  );

  const fetchURL = useCallback(async () => {
    const raw = browserUrl.trim();
    if (!raw || isLoading) return;
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setIsLoading(true);
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', content: `Summarize link: ${url}` },
    ]);
    setMode('chat');

    const result = await fetchAndSummarizeURL(url, apiKey, aiModel);
    setMessages((prev) => [
      ...prev,
      {
        id: `a_${Date.now() + 1}`,
        role: 'assistant',
        content: result.content || result.error || 'Could not summarize that link.',
        isError: Boolean(result.error && !result.content),
        note: result.note,
      },
    ]);
    setIsLoading(false);
    setBrowserUrl('');
  }, [browserUrl, isLoading, apiKey, aiModel]);

  const setBotPosition = (next: 'left' | 'right' | 'minimized') => {
    updateSettings({ aiBotPosition: next });
  };

  // Safe placement style
  const triggerPositionStyle =
    position === 'left'
      ? { left: 14, right: 'auto' as const }
      : { right: 14, left: 'auto' as const };

  // Hide completely on Profile pages/forms and welcome screen
  if (isHiddenRoute) {
    return null;
  }

  const hideTriggerTemporarily = !isOpen && (inputFocused || dialogOpen);

  return (
    <>
      {/* ── Minimized Edge Tab OR Compact 48px Floating Mascot Trigger ── */}
      {!hideTriggerTemporarily && !isOpen && position === 'minimized' ? (
        <div
          className="floating-ai-btn"
          style={{ right: 0, left: 'auto' }}
        >
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Open Buddy AI Assistant"
            style={{
              height: 44,
              padding: '0 10px 0 8px',
              borderRadius: '14px 0 0 14px',
              background: 'linear-gradient(135deg, #2B6FF7 0%, #1D5CE5 100%)',
              border: '1px solid rgba(255,255,255,0.35)',
              borderRight: 'none',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              boxShadow: '0 6px 16px rgba(22, 68, 184, 0.28)',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/characters/ai-buddy.webp"
              alt=""
              draggable={false}
              style={{ width: 24, height: 24, objectFit: 'contain' }}
            />
            <span style={{ fontSize: 11, fontWeight: 700 }}>Buddy</span>
          </button>
        </div>
      ) : (
        !hideTriggerTemporarily && !isOpen && (
          <div className="floating-ai-btn" style={triggerPositionStyle}>
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              aria-label="Open Buddy AI Assistant"
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 70%, #1341B3 100%)',
                border: '2px solid #FFFFFF',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                overflow: 'hidden',
                boxShadow: '0 8px 20px rgba(29, 92, 229, 0.30)',
                position: 'relative',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/characters/ai-buddy.webp"
                alt="AI Buddy"
                draggable={false}
                style={{ width: 44, height: 44, objectFit: 'contain', transform: 'translateY(2px)' }}
              />
            </button>
          </div>
        )
      )}

      {/* ── Responsive Bottom Sheet / Side Panel ── */}
      {isOpen && (
        <>
          <div
            onClick={() => setIsOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(7, 15, 36, 0.45)',
              backdropFilter: 'blur(3px)',
              zIndex: 70,
            }}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Buddy AI Assistant"
            className="ai-sheet-container"
            style={{
              position: 'fixed',
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 71,
              background: 'var(--bg-surface)',
              borderRadius: '22px 22px 0 0',
              border: '1px solid var(--border)',
              maxHeight: '85dvh',
              height: '72dvh',
              maxWidth: 520,
              margin: '0 auto',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 -10px 36px rgba(0, 0, 0, 0.24)',
              overflow: 'hidden',
            }}
          >
            {/* Drag Handle */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0 4px', flexShrink: 0 }}>
              <div style={{ width: 34, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
            </div>

            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '6px 14px 10px',
                borderBottom: '1px solid var(--border)',
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 100%)',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  border: '1.5px solid #FFFFFF',
                  flexShrink: 0,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/characters/ai-buddy.webp" alt="" style={{ width: 36, height: 36, objectFit: 'contain' }} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="font-display" style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                  Buddy AI
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {aiConfigured
                    ? 'SIT Lab · Team Gorkodi · Ready'
                    : serverKeyReady === false
                    ? 'Timetable ready · Add key for LLM chat'
                    : 'Checking Buddy AI status...'}
                </div>
              </div>

              <Link
                href="/buddy"
                onClick={() => setIsOpen(false)}
                style={{
                  padding: '5px 9px',
                  borderRadius: 9,
                  background: 'rgba(var(--accent-rgb), 0.12)',
                  color: 'var(--accent)',
                  fontSize: 11,
                  fontWeight: 700,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                Full chat
              </Link>

              {/* Placement & utility controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <button
                  type="button"
                  onClick={() => setBotPosition(position === 'left' ? 'right' : 'left')}
                  title={position === 'left' ? 'Move button right' : 'Move button left'}
                  aria-label={position === 'left' ? 'Move button to right' : 'Move button to left'}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 9,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-tertiary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  {position === 'left' ? <PanelRight size={16} /> : <PanelLeft size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBotPosition('minimized');
                    setIsOpen(false);
                  }}
                  title="Minimize to edge tab"
                  aria-label="Minimize AI button to edge tab"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 9,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-tertiary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Minimize2 size={15} />
                </button>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 9,
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-tertiary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close AI Assistant"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 9,
                    border: 'none',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <ChevronDown size={18} />
                </button>
              </div>
            </div>

            {/* Mode Switcher */}
            <div style={{ display: 'flex', gap: 6, padding: '10px 14px 0', flexShrink: 0 }}>
              {[
                { id: 'chat' as const, icon: <Bot size={14} />, label: 'Chat' },
                { id: 'browser' as const, icon: <Globe size={14} />, label: 'Summarize URL' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  style={{
                    flex: 1,
                    minHeight: 38,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    borderRadius: 10,
                    border: `1px solid ${mode === tab.id ? 'var(--accent)' : 'var(--border)'}`,
                    background: mode === tab.id ? 'rgba(var(--accent-rgb), 0.12)' : 'transparent',
                    color: mode === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            {/* URL Input Mode */}
            {mode === 'browser' && (
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '0 12px',
                      minHeight: 44,
                      background: 'var(--bg-base)',
                      borderRadius: 12,
                      border: '1px solid var(--border)',
                    }}
                  >
                    <LinkIcon size={14} color="var(--text-tertiary)" />
                    <input
                      type="url"
                      placeholder="https://en.wikipedia.org/..."
                      value={browserUrl}
                      onChange={(e) => setBrowserUrl(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && fetchURL()}
                      style={{
                        flex: 1,
                        background: 'none',
                        border: 'none',
                        outline: 'none',
                        fontSize: 13,
                        color: 'var(--text-primary)',
                        fontFamily: 'var(--font-sans)',
                        minWidth: 0,
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={fetchURL}
                    disabled={isLoading || !browserUrl.trim()}
                    aria-label="Fetch and summarize URL"
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: isLoading || !browserUrl.trim() ? 'var(--bg-elevated)' : 'var(--accent)',
                      color: isLoading || !browserUrl.trim() ? 'var(--text-tertiary)' : '#FFFFFF',
                      border: 'none',
                      cursor: isLoading || !browserUrl.trim() ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />}
                  </button>
                </div>
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6 }}>
                  Fetched securely via the app server with private-network protection.
                </p>
              </div>
            )}

            {/* Message Feed */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {messages.length === 0 && (
                <div style={{ textAlign: 'center', padding: '12px 6px' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/characters/ai-buddy.webp"
                    alt="Buddy AI"
                    style={{ width: 84, height: 84, objectFit: 'contain', margin: '0 auto 8px', display: 'block' }}
                  />
                  <div className="font-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                    Hey {data?.settings?.name?.split(' ')[0] || 'there'}!
                  </div>
                  <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', margin: '4px auto 14px', maxWidth: 280 }}>
                    I&apos;m Buddy, your intelligent campus companion by Team Gorkodi. Ask about SIT rules, classes, tasks, or exams.
                  </p>

                  {!aiConfigured && serverKeyReady === false && (
                    <Link
                      href="/profile/ai"
                      onClick={() => setIsOpen(false)}
                      style={{
                        display: 'block',
                        padding: '9px 12px',
                        borderRadius: 12,
                        background: 'rgba(245, 158, 11, 0.14)',
                        border: '1px solid rgba(245, 158, 11, 0.35)',
                        color: 'var(--text-primary)',
                        fontSize: 12,
                        textDecoration: 'none',
                        marginBottom: 12,
                      }}
                    >
                      No AI key detected yet — tap to configure in <strong>Profile → AI Assistant</strong>. Timetable queries still work offline.
                    </Link>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                    {QUICK_PROMPTS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => sendMessage(p)}
                        style={{
                          minHeight: 44,
                          padding: '8px 10px',
                          borderRadius: 12,
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border)',
                          color: 'var(--text-primary)',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          textAlign: 'left',
                          lineHeight: 1.3,
                        }}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                    gap: 8,
                    alignItems: 'flex-end',
                  }}
                >
                  <div style={{ maxWidth: '86%', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div
                      style={{
                        padding: '10px 13px',
                        borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                        background:
                          msg.role === 'user'
                            ? 'var(--accent)'
                            : msg.isError
                            ? 'rgba(239,68,68,0.1)'
                            : 'var(--bg-elevated)',
                        color:
                          msg.role === 'user'
                            ? '#FFFFFF'
                            : msg.isError
                            ? '#EF4444'
                            : 'var(--text-primary)',
                        border:
                          msg.role === 'user'
                            ? 'none'
                            : msg.isError
                            ? '1px solid rgba(239,68,68,0.3)'
                            : '1px solid var(--border)',
                        fontSize: 13.5,
                        lineHeight: 1.5,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {msg.isError && (
                        <AlertCircle size={14} style={{ display: 'inline', marginRight: 5, verticalAlign: '-2px' }} />
                      )}
                      {msg.content || (msg.streaming ? 'Thinking...' : '')}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 4 }}>
                      {msg.note && (
                        <span style={{ fontSize: 10.5, color: 'var(--text-tertiary)' }}>{msg.note}</span>
                      )}
                      {msg.isError && msg.retryPrompt && (
                        <button
                          type="button"
                          onClick={() => sendMessage(msg.retryPrompt)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            background: 'none',
                            border: 'none',
                            color: 'var(--accent)',
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <RefreshCw size={12} /> Retry
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <div ref={chatEndRef} />
            </div>

            {/* Safe-Area Input Bar */}
            <div
              style={{
                padding: '10px 12px',
                paddingBottom: 'calc(10px + env(safe-area-inset-bottom))',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                gap: 8,
                alignItems: 'center',
                background: 'var(--bg-surface)',
                flexShrink: 0,
              }}
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Ask about classes, tasks, or exams..."
                style={{
                  flex: 1,
                  minHeight: 44,
                  background: 'var(--bg-base)',
                  border: '1px solid var(--border)',
                  borderRadius: 999,
                  padding: '0 15px',
                  fontSize: 14,
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)',
                  outline: 'none',
                  minWidth: 0,
                }}
              />

              {isLoading ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  aria-label="Stop response"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: '#EF4444',
                    color: '#FFFFFF',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Square size={16} fill="#FFFFFF" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => sendMessage()}
                  disabled={!input.trim()}
                  aria-label="Send message"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: !input.trim() ? 'var(--bg-elevated)' : 'var(--accent)',
                    color: !input.trim() ? 'var(--text-tertiary)' : '#FFFFFF',
                    border: 'none',
                    cursor: !input.trim() ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Send size={17} />
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* Keep button unobtrusive when sheet is closed on desktop */}
      {isOpen && (
        <style>{`
          @media (min-width: 768px) {
            .ai-sheet-container {
              left: auto !important;
              right: 20px !important;
              bottom: 20px !important;
              width: 410px !important;
              height: 600px !important;
              max-height: calc(100dvh - 100px) !important;
              border-radius: 20px !important;
            }
          }
        `}</style>
      )}
    </>
  );
}
