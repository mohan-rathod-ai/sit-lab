'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Play, Pause, RotateCcw, Volume2, VolumeX, Bot,
  Send, Trash2, ChevronDown, ChevronUp, Sparkles
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SUBJECTS, SubjectCode } from '@/lib/timetable-data';
import { ChatMessage } from '@/lib/store';

type Mode = 'focus' | 'short-break' | 'long-break';
const DURATIONS: Record<Mode, number> = {
  'focus':       25 * 60,
  'short-break': 5 * 60,
  'long-break':  15 * 60,
};
const MODE_LABELS: Record<Mode, string> = {
  'focus':       '🧠 Focus',
  'short-break': '☕ Short Break',
  'long-break':  '🌴 Long Break',
};

const QUICK_PROMPTS = [
  'What should I study today?',
  'Explain Binary Trees simply',
  'Help me plan for I Test',
  'Give me 3 study tips',
  'Explain OS scheduling algorithms',
  'What is COA pipeline?',
];

export default function FocusPage() {
  const { data, addStudySession, addChatMessage, clearChat } = useApp();
  const [mode, setMode] = useState<Mode>('focus');
  const [secondsLeft, setSecondsLeft] = useState(DURATIONS['focus']);
  const [running, setRunning] = useState(false);
  const [completedPomodoros, setCompletedPomodoros] = useState(0);
  const [selectedSubject, setSelectedSubject] = useState<SubjectCode | ''>('');
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [muted, setMuted] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const totalSeconds = DURATIONS[mode];
  const progress = ((totalSeconds - secondsLeft) / totalSeconds) * 100;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            setRunning(false);
            if (mode === 'focus') {
              setCompletedPomodoros(c => c + 1);
              if (selectedSubject && sessionStart) {
                addStudySession({
                  subjectId: selectedSubject as SubjectCode,
                  startedAt: sessionStart.toISOString(),
                  endedAt: new Date().toISOString(),
                  durationMinutes: 25,
                  type: 'pomodoro',
                });
              }
              setMode('short-break');
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, mode, selectedSubject, sessionStart, addStudySession]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [data.chatMessages, isAiLoading]);

  const handleStart = () => {
    if (!running) setSessionStart(new Date());
    setRunning(true);
  };
  const handlePause = () => setRunning(false);
  const handleReset = () => { setRunning(false); setSecondsLeft(DURATIONS[mode]); };
  const handleModeChange = (m: Mode) => { setMode(m); setSecondsLeft(DURATIONS[m]); setRunning(false); };

  const sendMessage = async (content: string) => {
    if (!content.trim() || isAiLoading) return;
    const userMsg = content.trim();
    setChatInput('');
    addChatMessage({ role: 'user', content: userMsg });
    setIsAiLoading(true);

    try {
      const apiKey = data.settings.aiApiKey;
      if (!apiKey) {
        addChatMessage({
          role: 'assistant',
          content: '⚠️ No API key found. Go to **Profile → AI Settings** and add your OpenRouter API key (free at openrouter.ai) to enable AI chat.',
        });
        setIsAiLoading(false);
        return;
      }

      const systemContext = `You are ClassFlow AI, an academic assistant for ${data.settings.name} (${data.settings.usn}), 
a ${data.settings.year} ${data.settings.department} student at ${data.settings.college}.
Current semester: ${data.settings.semester}.
Key academic dates: I Test Oct 29-31 2026, II Test Dec 14-16 2026, Semester End Exam Jan 2-23 2027.
Be concise, helpful, and encouraging. Use markdown formatting. Answer in 2-4 paragraphs max.`;

      const messages = data.chatMessages.slice(-10).map(m => ({
        role: m.role,
        content: m.content,
      }));
      messages.push({ role: 'user', content: userMsg });

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages,
          apiKey,
          model: data.settings.aiModel || 'meta-llama/llama-3.2-3b-instruct:free',
          systemContext,
        }),
      });
      const d = await res.json();
      addChatMessage({ role: 'assistant', content: d.content || d.error || 'No response.' });
    } catch {
      addChatMessage({ role: 'assistant', content: '❌ Connection error. Check your internet and try again.' });
    }
    setIsAiLoading(false);
  };

  const today = new Date().toISOString().split('T')[0];
  const todaySessions = data.studySessions.filter(s => s.startedAt.startsWith(today));
  const todayMinutes = todaySessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  const radius = 110;
  const circumference = 2 * Math.PI * radius;
  const dash = circumference * (progress / 100);

  const modeColor: Record<Mode, string> = {
    'focus':       'var(--accent)',
    'short-break': '#22C55E',
    'long-break':  '#0EA5E9',
  };

  return (
    <div className="screen">
      {/* Header */}
      <div className="subpage-hero" style={{ background: 'radial-gradient(circle at 86% 35%, rgba(186, 230, 253, 0.45), transparent 46%), linear-gradient(142deg, #38BDF8 0%, #1D5CE5 58%, #1341B3 100%)' }}>
        <div style={{ position: 'relative', zIndex: 2, flex: 1, minWidth: 0 }}>
          <h1 className="font-display" style={{ fontSize: 'clamp(1.5rem, 3.2vw, 2.1rem)', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.12 }}>
            Focus Studio
          </h1>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 4 }}>
            {completedPomodoros} sessions · {todayMinutes} min focused today
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/characters/focus.webp" alt="" aria-hidden="true" className="subpage-hero-mascot" draggable={false} />
      </div>

      {/* Mode selector */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 6, marginBottom: 24 }}>
        {(Object.keys(DURATIONS) as Mode[]).map(m => (
          <button
            key={m}
            onClick={() => handleModeChange(m)}
            id={`mode-${m}`}
            style={{
              flex: 1, padding: '8px 4px',
              borderRadius: 'var(--radius-md)',
              border: `1.5px solid ${mode === m ? modeColor[m] : 'var(--border)'}`,
              background: mode === m ? modeColor[m] + '15' : 'var(--bg-surface)',
              color: mode === m ? modeColor[m] : 'var(--text-tertiary)',
              fontSize: 10, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s ease',
            }}
          >
            {MODE_LABELS[m]}
          </button>
        ))}
      </div>

      {/* Subject picker */}
      <div className="animate-fade-up" style={{ marginBottom: 28 }}>
        <select
          className="input"
          value={selectedSubject}
          onChange={e => setSelectedSubject(e.target.value as SubjectCode)}
          id="focus-subject-select"
          style={{ textAlign: 'center' }}
        >
          <option value="">Select a subject (optional)</option>
          {Object.values(SUBJECTS).filter(s => !['DSLab','JavaLab','COALab','USPLab','CppLab'].includes(s.id)).map(s => (
            <option key={s.id} value={s.id}>{s.icon} {s.shortName}</option>
          ))}
        </select>
      </div>

      {/* Timer ring */}
      <div className="animate-fade-up" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 32 }}>
        <div style={{ position: 'relative', width: 280, height: 280 }}>
          <svg width="280" height="280" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="140" cy="140" r={radius} fill="none" stroke="var(--border)" strokeWidth="12" />
            <circle
              cx="140" cy="140" r={radius} fill="none"
              stroke={modeColor[mode]} strokeWidth="12" strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference - dash}`}
              style={{ transition: 'stroke-dasharray 0.5s ease' }}
            />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {selectedSubject && SUBJECTS[selectedSubject as SubjectCode] && (
              <div style={{ fontSize: 28, marginBottom: 6 }}>{SUBJECTS[selectedSubject as SubjectCode].icon}</div>
            )}
            <div style={{ fontSize: 54, fontWeight: 800, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.03em', lineHeight: 1 }}>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 6 }}>
              {MODE_LABELS[mode].split(' ').slice(1).join(' ')}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{
              width: 10, height: 10, borderRadius: '50%',
              background: i < (completedPomodoros % 4) ? modeColor['focus'] : 'var(--border)',
              transition: 'background 0.3s ease',
            }} />
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 16, justifyContent: 'center', marginBottom: 32 }}>
        <button
          onClick={handleReset}
          aria-label="Reset timer"
          id="reset-timer-btn"
          style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--bg-surface)', border: '1.5px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-secondary)' }}
        >
          <RotateCcw size={20} />
        </button>
        <button
          onClick={running ? handlePause : handleStart}
          aria-label={running ? 'Pause timer' : 'Start timer'}
          id="start-pause-btn"
          style={{ width: 72, height: 72, borderRadius: '50%', background: modeColor[mode], border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: `0 8px 24px ${modeColor[mode]}50`, transition: 'transform 0.2s cubic-bezier(0.34,1.56,0.64,1)' }}
          onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.07)')}
          onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
        >
          {running ? <Pause size={28} color="white" fill="white" /> : <Play size={28} color="white" fill="white" style={{ marginLeft: 3 }} />}
        </button>
        <button
          onClick={() => setMuted(!muted)}
          aria-label={muted ? 'Unmute' : 'Mute'}
          id="mute-btn"
          style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--bg-surface)', border: '1.5px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: muted ? 'var(--text-tertiary)' : 'var(--accent)' }}
        >
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
      </div>

      {/* ─── AI Chat ─── */}
      <div className="animate-fade-up">
        <button
          onClick={() => setShowChat(!showChat)}
          id="toggle-ai-chat"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            background: showChat ? 'var(--accent)' : 'var(--bg-surface)',
            border: `1px solid ${showChat ? 'var(--accent)' : 'var(--border)'}`,
            borderRadius: showChat ? '16px 16px 0 0' : 'var(--radius-md)',
            cursor: 'pointer',
            color: showChat ? 'white' : 'var(--text-primary)',
            transition: 'all 0.2s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bot size={20} />
            <span style={{ fontWeight: 700, fontSize: 15 }}>AI Study Assistant</span>
            <Sparkles size={14} style={{ opacity: 0.7 }} />
          </div>
          {showChat ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {showChat && (
          <div style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--accent)30',
            borderTop: 'none',
            borderRadius: '0 0 16px 16px',
            overflow: 'hidden',
          }}>
            {/* Messages */}
            <div style={{ height: 320, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {data.chatMessages.length === 0 && (
                <div style={{ textAlign: 'center', padding: '24px 16px' }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🤖</div>
                  <div style={{ fontSize: 14, color: 'var(--text-secondary)', fontWeight: 600, marginBottom: 4 }}>
                    Hi {data.settings.name?.split(' ')[0]}! I&apos;m your study assistant.
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                    Ask me anything about your subjects or use a quick prompt below.
                  </div>
                  {!data.settings.aiApiKey && (
                    <div style={{ marginTop: 12, padding: '10px 14px', background: '#FEF3C7', borderRadius: 10, fontSize: 12, color: '#92400E' }}>
                      ⚠️ Add OpenRouter API key in Profile to enable AI
                    </div>
                  )}
                </div>
              )}

              {data.chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  }}
                >
                  <div style={{
                    maxWidth: '85%',
                    padding: '10px 14px',
                    borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                    background: msg.role === 'user' ? 'var(--accent)' : 'var(--bg-base)',
                    color: msg.role === 'user' ? 'white' : 'var(--text-primary)',
                    fontSize: 13,
                    lineHeight: 1.6,
                    border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}>
                    {msg.content}
                  </div>
                </div>
              ))}

              {isAiLoading && (
                <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                  <div style={{
                    padding: '10px 16px', borderRadius: '16px 16px 16px 4px',
                    background: 'var(--bg-base)', border: '1px solid var(--border)',
                    display: 'flex', gap: 4, alignItems: 'center',
                  }}>
                    {[0, 1, 2].map(i => (
                      <div key={i} style={{
                        width: 7, height: 7, borderRadius: '50%',
                        background: 'var(--accent)',
                        animation: `bounce 1s ease infinite`,
                        animationDelay: `${i * 0.15}s`,
                      }} />
                    ))}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Quick prompts */}
            {data.chatMessages.length === 0 && (
              <div style={{ padding: '0 16px 12px', display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
                {QUICK_PROMPTS.map(p => (
                  <button
                    key={p}
                    onClick={() => sendMessage(p)}
                    style={{
                      padding: '6px 12px', borderRadius: 'var(--radius-pill)', flexShrink: 0,
                      background: 'var(--bg-base)', border: '1px solid var(--border)',
                      color: 'var(--text-secondary)', fontSize: 11, fontWeight: 600, cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: 8 }}>
              <input
                className="input"
                placeholder="Ask AI anything..."
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(chatInput)}
                id="ai-chat-input"
                style={{ flex: 1, borderRadius: 'var(--radius-pill)' }}
              />
              <button
                onClick={() => sendMessage(chatInput)}
                disabled={isAiLoading || !chatInput.trim()}
                style={{
                  width: 40, height: 40, borderRadius: '50%',
                  background: isAiLoading || !chatInput.trim() ? 'var(--border)' : 'var(--accent)',
                  border: 'none', cursor: isAiLoading ? 'wait' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}
                id="ai-send-btn"
              >
                <Send size={16} color="white" />
              </button>
              {data.chatMessages.length > 0 && (
                <button
                  onClick={clearChat}
                  title="Clear chat"
                  style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--bg-base)', border: '1px solid var(--border)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: 'var(--text-tertiary)' }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Session history */}
      {todaySessions.length > 0 && (
        <div className="animate-fade-up" style={{ marginTop: 24 }}>
          <div className="section-header" style={{ marginBottom: 12 }}>
            <span className="section-title">Today&apos;s Sessions</span>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>{todayMinutes}min total</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {todaySessions.slice(-5).reverse().map((s) => {
              const sub = SUBJECTS[s.subjectId];
              return (
                <div key={s.id} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
                  background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
                }}>
                  <span style={{ fontSize: 18 }}>{sub?.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{sub?.shortName}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{s.durationMinutes}min · {s.type}</div>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                    {new Date(s.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
}
