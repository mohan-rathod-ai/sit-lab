'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  Send,
  Square,
  Plus,
  History,
  Search,
  Copy,
  Check,
  BookmarkPlus,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Paperclip,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Flag,
  X,
  Languages,
  Shield,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Info,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import {
  BRAND,
  BUDDY_LANGUAGES,
  BUDDY_MODES,
  BUDDY_QUICK_ACTIONS,
  VERIFICATION_BADGES,
  type BuddyLanguage,
  type BuddyModeId,
  type CitationItem,
  type PendingToolAction,
  type VerificationBadgeId,
} from '@/lib/buddy-constants';
import {
  checkServerBuddyStatus,
  sendBuddyMessage,
  submitBuddyFeedback,
  type AIMessage,
  type ServerBuddyStatus,
} from '@/lib/ai-client';
import { BuddyMarkdown } from '@/components/buddy/BuddyMarkdown';
import { VerificationBadge, CitationCards } from '@/components/buddy/VerificationBadge';
import {
  BuddyRichCards,
  BuddyProposedActionCard,
  type BuddyActionUiState,
} from '@/components/buddy/BuddyRichCards';
import {
  modelSupportsToolCalling,
  type BuddyProposedAction,
  type BuddyStructuredCard,
} from '@/lib/buddy-agent-registry';
import {
  loadBuddyActivity,
  loadBuddyMemory,
  loadBuddyPermissions,
  saveBuddyMemory,
} from '@/lib/buddy-permissions';
import {
  executeBuddyClientAction,
  undoBuddyActivity,
  type BuddyAppMutators,
} from '@/lib/buddy-client-actions';
import { extractMentionedSubjectCode } from '@/lib/buddy-agent-engine';
import { DEFAULT_SETTINGS } from '@/lib/store';
import type { MinimizedStudentSnapshot } from '@/lib/buddy-tools';

const CONVERSATIONS_KEY = 'sitlab_buddy_conversations_v1';

interface BuddyMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  mode?: BuddyModeId;
  verificationBadge?: VerificationBadgeId;
  citations?: CitationItem[];
  toolsUsed?: string[];
  pendingActions?: PendingToolAction[];
  actionStates?: BuddyActionUiState[];
  structuredCards?: BuddyStructuredCard[];
  partialFailures?: string[];
  agentMode?: 'tool_calling' | 'intent_router';
  modelUsed?: string;
  note?: string;
  isError?: boolean;
  retryPrompt?: string;
  streaming?: boolean;
  attachmentLabel?: string;
  feedback?: 'up' | 'down' | 'report';
}

interface BuddyConversation {
  id: string;
  title: string;
  mode: BuddyModeId;
  updatedAt: string;
  messages: BuddyMessageItem[];
}

function loadConversations(): BuddyConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    return [];
  }
}

function saveConversations(items: BuddyConversation[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // Storage quota guard
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function createInitialConversation(): BuddyConversation {
  return {
    id: `conv_${Date.now()}`,
    title: 'New chat',
    mode: 'campus',
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

export default function BuddyAIPage() {
  const app = useApp();
  const { data, addNote, addTask } = app;
  const [conversations, setConversations] = useState<BuddyConversation[]>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded : [createInitialConversation()];
  });
  const [activeId, setActiveId] = useState<string>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0].id : '';
  });
  const [mode, setMode] = useState<BuddyModeId>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0].mode || 'campus' : 'campus';
  });
  const [language, setLanguage] = useState<BuddyLanguage>('auto');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [serverStatus, setServerStatus] = useState<ServerBuddyStatus | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [legendOpen, setLegendOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [attachmentText, setAttachmentText] = useState('');
  const [attachmentLabel, setAttachmentLabel] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<BuddyMessageItem | null>(null);
  const [reportComment, setReportComment] = useState('');

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  }, []);

  useEffect(() => {
    let active = true;
    checkServerBuddyStatus().then((status) => {
      if (active) setServerStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const effectiveActiveId = activeId || conversations[0]?.id || '';

  useEffect(() => {
    if (conversations.length > 0) {
      saveConversations(conversations);
    }
  }, [conversations]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === effectiveActiveId) ?? conversations[0] ?? null,
    [conversations, effectiveActiveId]
  );

  const messages = useMemo(() => activeConversation?.messages ?? [], [activeConversation]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, []);

  const appMutators = useMemo<BuddyAppMutators>(
    () => ({
      data: app.data,
      addTask: app.addTask,
      updateTask: app.updateTask,
      completeTask: app.completeTask,
      deleteTask: app.deleteTask,
      addNote: app.addNote,
      updateNote: app.updateNote,
      deleteNote: app.deleteNote,
      addAttendance: app.addAttendance,
      setSubjectAttendanceTotal: app.setSubjectAttendanceTotal,
      removeSubjectAttendanceTotal: app.removeSubjectAttendanceTotal,
      setCgpaSemesters: app.setCgpaSemesters,
      updateSettings: app.updateSettings,
      addFlashcard: app.addFlashcard,
      deleteFlashcard: app.deleteFlashcard,
      addStudySession: app.addStudySession,
      importAllData: app.importAllData,
    }),
    [app]
  );

  const minimizedStudentContext = useMemo<MinimizedStudentSnapshot>(() => {
    const firstName = (data.settings.name || '').trim().split(/\s+/)[0] || undefined;
    const memory = loadBuddyMemory();
    return {
      firstName,
      department: data.settings.department || undefined,
      semester: data.settings.semester || undefined,
      section: data.settings.section || undefined,
      group: data.settings.group || undefined,
      targetAttendance: data.settings.targetAttendance,
      lowAttendanceAlertThreshold: data.settings.lowAttendanceAlertThreshold,
      focusDurationMinutes: data.settings.focusDurationMinutes,
      theme: data.settings.theme,
      notificationsEnabled: data.settings.notificationsEnabled,
      classReminderMinutes: data.settings.classReminderMinutes,
      timetable: data.timetable.slice(0, 50),
      pendingTasks: data.tasks.filter((t) => t.status === 'pending').slice(0, 25),
      allTasks: data.tasks.slice(0, 60),
      exams: data.exams.slice(0, 20),
      pinnedNotes: data.notes.filter((n) => n.isPinned).slice(0, 10),
      notes: data.notes.slice(0, 30),
      syllabusModules: data.syllabusModules.slice(0, 40),
      attendanceTotals: data.attendanceTotals,
      attendanceRecords: data.attendance.slice(0, 120),
      cgpaSemesters: data.cgpaSemesters,
      customSubjects: data.customSubjects,
      studySessionCount: data.studySessions.length,
      lastSubjectId: memory.enabled ? memory.lastSubjectId : undefined,
    };
  }, [data]);

  const aiKeyReady = Boolean(data.settings.aiApiKey?.trim()) || serverStatus?.serverKeyConfigured === true;

  const updateActiveMessages = useCallback(
    (updater: (prev: BuddyMessageItem[]) => BuddyMessageItem[], titleHint?: string) => {
      const targetId = activeId || conversations[0]?.id;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== targetId) return c;
          const nextMessages = updater(c.messages);
          const nextTitle =
            c.title === 'New chat' && titleHint ? titleHint.slice(0, 42) : c.title;
          return {
            ...c,
            title: nextTitle,
            mode,
            updatedAt: new Date().toISOString(),
            messages: nextMessages,
          };
        })
      );
    },
    [activeId, conversations, mode]
  );

  const startNewChat = () => {
    abortRef.current?.abort();
    setIsLoading(false);
    const fresh: BuddyConversation = {
      id: `conv_${Date.now()}`,
      title: 'New chat',
      mode,
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setAttachmentText('');
    setAttachmentLabel('');
    setImageDataUrl('');
    setHistoryOpen(false);
  };

  const deleteConversation = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (id === activeId) {
        if (next.length > 0) {
          setActiveId(next[0].id);
        } else {
          const fresh: BuddyConversation = {
            id: `conv_${Date.now()}`,
            title: 'New chat',
            mode: 'campus',
            updatedAt: new Date().toISOString(),
            messages: [],
          };
          setActiveId(fresh.id);
          return [fresh];
        }
      }
      return next;
    });
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    updateActiveMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
  };

  const sendMessage = useCallback(
    async (overridePrompt?: string, overrideMode?: BuddyModeId) => {
      const text = (overridePrompt ?? input).trim();
      if (!text || isLoading || !effectiveActiveId) return;

      const effectiveMode = overrideMode ?? mode;
      if (overrideMode) setMode(overrideMode);
      if (!overridePrompt) setInput('');

      const attachedDocText = attachmentText;
      const attachedImg = imageDataUrl;
      const attachedLbl = attachmentLabel;
      setAttachmentText('');
      setImageDataUrl('');
      setAttachmentLabel('');

      const userMsg: BuddyMessageItem = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
        mode: effectiveMode,
        attachmentLabel: attachedLbl || undefined,
      };
      const assistantId = `a_${Date.now() + 1}`;
      const placeholder: BuddyMessageItem = {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        mode: effectiveMode,
        streaming: true,
      };

      const historyForApi: AIMessage[] = [
        ...messages
          .filter((m) => !m.isError)
          .slice(-10)
          .map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: text },
      ];

      updateActiveMessages((prev) => [...prev, userMsg, placeholder], text);
      setIsLoading(true);

      const activeModel = data.settings.aiModel || DEFAULT_SETTINGS.aiModel || 'openai/gpt-4o';
      const shouldUseToolCalling = modelSupportsToolCalling(activeModel);
      const permissions = loadBuddyPermissions();
      const mentionedSubj = extractMentionedSubjectCode(text, data.customSubjects);
      if (mentionedSubj) {
        const mem = loadBuddyMemory();
        if (mem.enabled) {
          saveBuddyMemory({ ...mem, lastSubjectId: mentionedSubj.id });
        }
      }

      const buildInitialActionStates = (proposed?: BuddyProposedAction[]): BuddyActionUiState[] => {
        if (!proposed || proposed.length === 0) return [];
        return proposed.map((act) => {
          if (!act.confirmationRequired) {
            const execRes = executeBuddyClientAction(act, appMutators, permissions, {
              userConfirmed: false,
            });
            if (execRes.ok && act.toolName === 'change_language' && typeof act.payload.language === 'string') {
              setLanguage(act.payload.language as BuddyLanguage);
            }
            return {
              action: { ...act, status: execRes.ok ? 'confirmed' : 'pending' },
              result: execRes,
            };
          }
          return { action: act };
        });
      };

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await sendBuddyMessage({
          apiKey: data.settings.aiApiKey,
          model: activeModel,
          messages: historyForApi,
          mode: effectiveMode,
          language,
          studentContext: minimizedStudentContext,
          permissions,
          attachmentText: attachedDocText || undefined,
          imageDataUrl: attachedImg || undefined,
          stream: !shouldUseToolCalling,
          signal: controller.signal,
          onMeta: (meta) => {
            updateActiveMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      verificationBadge: meta.verificationBadge,
                      citations: meta.citations,
                      toolsUsed: meta.toolsUsed,
                      pendingActions: meta.pendingActions,
                      structuredCards: meta.structuredCards,
                      partialFailures: meta.partialFailures,
                      agentMode: meta.agentMode,
                      modelUsed: meta.modelUsed,
                      note: meta.note,
                    }
                  : m
              )
            );
          },
          onChunk: (partial) => {
            updateActiveMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: partial } : m))
            );
          },
        });

        if (res.error) {
          updateActiveMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: res.error || 'Could not reach Buddy AI.',
                    isError: true,
                    streaming: false,
                    retryPrompt: text,
                  }
                : m
            )
          );
        } else {
          const initialActionStates = buildInitialActionStates(res.proposedActions);
          updateActiveMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: res.content || 'No response received.',
                    verificationBadge: res.verificationBadge ?? m.verificationBadge,
                    citations: res.citations ?? m.citations,
                    toolsUsed: res.toolsUsed ?? m.toolsUsed,
                    pendingActions: res.pendingActions ?? m.pendingActions,
                    actionStates: initialActionStates.length > 0 ? initialActionStates : m.actionStates,
                    structuredCards: res.structuredCards ?? m.structuredCards,
                    partialFailures: res.partialFailures ?? m.partialFailures,
                    agentMode: res.agentMode ?? m.agentMode,
                    modelUsed: res.modelUsed ?? m.modelUsed,
                    note: res.note ?? m.note,
                    streaming: false,
                  }
                : m
            )
          );
        }
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        updateActiveMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: aborted ? m.content || 'Generation stopped.' : 'Connection interrupted. Please retry.',
                  isError: !aborted,
                  streaming: false,
                  retryPrompt: aborted ? undefined : text,
                }
              : m
          )
        );
      } finally {
        abortRef.current = null;
        setIsLoading(false);
      }
    },
    [
      input,
      isLoading,
      effectiveActiveId,
      mode,
      language,
      messages,
      attachmentText,
      imageDataUrl,
      attachmentLabel,
      data.settings.aiApiKey,
      data.settings.aiModel,
      data.customSubjects,
      appMutators,
      minimizedStudentContext,
      updateActiveMessages,
    ]
  );

  const handleCopy = async (msg: BuddyMessageItem) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((p) => (p === msg.id ? null : p)), 1600);
    } catch {
      showToast('Copy unavailable');
    }
  };

  const handleSaveNote = (msg: BuddyMessageItem) => {
    const title = `${BRAND.assistantName}: ${msg.content.replace(/[#*`]/g, '').slice(0, 44).trim()}`;
    addNote({
      title: title || `${BRAND.assistantName} Study Note`,
      content: msg.content,
      category: 'study',
      isPinned: false,
    });
    setSavedNoteId(msg.id);
    showToast('Saved to Notes');
    setTimeout(() => setSavedNoteId((p) => (p === msg.id ? null : p)), 2000);
  };

  const handleReadAloud = (msg: BuddyMessageItem) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('Read aloud not supported in this browser');
      return;
    }
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      msg.content.replace(/[#*`_$]/g, ' ').slice(0, 1800)
    );
    utterance.lang = language === 'kn' ? 'kn-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceInput = () => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice input is not supported in this browser');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = language === 'kn' ? 'kn-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type.startsWith('image/')) {
      if (file.size > 2.4 * 1024 * 1024) {
        showToast('Image must be under 2.4 MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setImageDataUrl(String(reader.result || ''));
        setAttachmentLabel(`Image: ${file.name}`);
      };
      reader.readAsDataURL(file);
      return;
    }

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      try {
        showToast('Reading PDF text...');
        const buf = await file.arrayBuffer();
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
        const maxPages = Math.min(doc.numPages, 12);
        const chunks: string[] = [];
        for (let i = 1; i <= maxPages; i++) {
          const page = await doc.getPage(i);
          const tc = await page.getTextContent();
          const line = (tc.items as Array<{ str?: string }>).map((x) => x.str ?? '').join(' ');
          chunks.push(`[Page ${i}] ${line}`);
        }
        const text = chunks.join('\n').trim().slice(0, 5000);
        if (!text) {
          showToast('PDF appears scanned — no selectable text found');
          return;
        }
        setAttachmentText(text);
        setAttachmentLabel(`PDF: ${file.name} (${maxPages}p)`);
      } catch {
        showToast('Could not read PDF text locally');
      }
      return;
    }

    if (file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name)) {
      const text = (await file.text()).slice(0, 5000);
      setAttachmentText(text);
      setAttachmentLabel(`File: ${file.name}`);
      return;
    }

    showToast('Attach a PDF, image, or text file');
  };

  const handleConfirmAction = (msgId: string, action: PendingToolAction, approve: boolean) => {
    if (approve) {
      addTask({
        title: action.payload.title,
        priority: action.payload.priority ?? 'medium',
        category: action.toolName === 'create_reminder' ? 'personal' : 'academic',
        dueDate: action.payload.dueDate,
        dueTime: action.payload.dueTime,
        description: action.payload.description,
        status: 'pending',
      });
      showToast(action.toolName === 'create_reminder' ? 'Reminder added to Tasks' : 'Task created');
    }
    updateActiveMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              pendingActions: (m.pendingActions ?? []).map((a) =>
                a.id === action.id ? { ...a, status: approve ? 'confirmed' : 'cancelled' } : a
              ),
            }
          : m
      )
    );
  };

  const handleProposedAction = (msgId: string, actionId: string, approve: boolean) => {
    const permissions = loadBuddyPermissions();
    updateActiveMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        return {
          ...m,
          actionStates: (m.actionStates ?? []).map((st) => {
            if (st.action.id !== actionId) return st;
            if (!approve) {
              return { ...st, action: { ...st.action, status: 'cancelled' } };
            }
            const res = executeBuddyClientAction(st.action, appMutators, permissions, {
              userConfirmed: true,
            });
            if (res.ok && st.action.toolName === 'change_language' && typeof st.action.payload.language === 'string') {
              setLanguage(st.action.payload.language as BuddyLanguage);
            }
            showToast(res.ok ? res.message : 'Action blocked or failed');
            return {
              action: { ...st.action, status: res.ok ? 'confirmed' : 'pending' },
              result: res,
            };
          }),
        };
      })
    );
  };

  const handleUndoAction = (msgId: string, actionId: string, activityId?: string) => {
    if (!activityId) return;
    const entry = loadBuddyActivity().find((e) => e.id === activityId);
    if (!entry?.undoSnapshot) {
      showToast('Undo snapshot no longer available');
      return;
    }
    const res = undoBuddyActivity(entry.id, entry.undoSnapshot, appMutators);
    showToast(res.message);
    if (res.ok) {
      updateActiveMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actionStates: (m.actionStates ?? []).map((st) =>
                  st.action.id === actionId ? { ...st, undone: true } : st
                ),
              }
            : m
        )
      );
    }
  };

  const handleCardCompleteTask = useCallback((taskId: string, title: string) => {
    const permissions = loadBuddyPermissions();
    const synth: BuddyProposedAction = {
      id: `card_done_${taskId}`,
      toolName: 'complete_task',
      domain: 'tasks',
      summary: `Complete "${title}"`,
      confirmationRequired: false,
      payload: { taskId, title },
      status: 'pending',
    };
    const res = executeBuddyClientAction(synth, appMutators, permissions, { userConfirmed: true });
    showToast(res.message);
  }, [appMutators, showToast]);

  const handleDisambiguate = useCallback((
    msgId: string,
    actionKind: 'complete_task' | 'reopen_task' | 'update_task' | 'delete_task',
    taskId: string,
    label: string
  ) => {
    const action: BuddyProposedAction = {
      id: `disambig_${actionKind}_${taskId}`,
      toolName: actionKind,
      domain: 'tasks',
      summary: `${actionKind.replace('_', ' ')}: "${label}"`,
      confirmationRequired: actionKind === 'delete_task',
      payload: { taskId, title: label },
      status: 'pending',
    };
    if (!action.confirmationRequired) {
      const permissions = loadBuddyPermissions();
      const res = executeBuddyClientAction(action, appMutators, permissions, { userConfirmed: true });
      showToast(res.message);
      updateActiveMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actionStates: [...(m.actionStates ?? []), { action: { ...action, status: res.ok ? 'confirmed' : 'pending' }, result: res }],
              }
            : m
        )
      );
    } else {
      updateActiveMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, actionStates: [...(m.actionStates ?? []), { action }] }
            : m
        )
      );
    }
  }, [appMutators, showToast, updateActiveMessages]);

  const handleFeedback = async (msg: BuddyMessageItem, rating: 'up' | 'down') => {
    updateActiveMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, feedback: rating } : m))
    );
    const prevUser = [...messages]
      .reverse()
      .find((m) => m.role === 'user' && m.createdAt <= msg.createdAt);
    await submitBuddyFeedback({
      sessionId: activeId,
      messageId: msg.id,
      rating,
      userQuery: prevUser?.content,
      assistantExcerpt: msg.content.slice(0, 400),
      verificationBadge: msg.verificationBadge,
      mode: msg.mode,
    });
    showToast(rating === 'up' ? 'Thanks for the feedback!' : 'Feedback recorded');
  };

  const submitReport = async () => {
    if (!reportTarget) return;
    const target = reportTarget;
    setReportTarget(null);
    updateActiveMessages((prev) =>
      prev.map((m) => (m.id === target.id ? { ...m, feedback: 'report' } : m))
    );
    await submitBuddyFeedback({
      sessionId: activeId,
      messageId: target.id,
      rating: 'report',
      category: 'incorrect_answer',
      comment: reportComment.trim(),
      assistantExcerpt: target.content.slice(0, 500),
      verificationBadge: target.verificationBadge,
      mode: target.mode,
    });
    setReportComment('');
    showToast('Report sent for Team Gorkodi review');
  };

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, historyQuery]);

  const activeModeMeta = BUDDY_MODES.find((m) => m.id === mode) ?? BUDDY_MODES[0];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100dvh - 68px - env(safe-area-inset-bottom))',
        maxWidth: 760,
        margin: '0 auto',
        background: 'var(--bg-base)',
      }}
    >
      {/* ── Compact Branded Header ── */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 16px',
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border)',
          flexShrink: 0,
        }}
      >
        <Link
          href="/home"
          aria-label="Back to Home"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <ArrowLeft size={16} />
        </Link>

        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 100%)',
            border: '1.5px solid #FFFFFF',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/characters/ai-buddy.webp" alt="Buddy AI mascot" style={{ width: 35, height: 35, objectFit: 'contain' }} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="font-display" style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.15 }}>
              {BRAND.assistantName}
            </span>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 999,
                background: `${activeModeMeta.accentHex}1A`,
                color: activeModeMeta.accentHex,
              }}
            >
              {activeModeMeta.shortLabel}
            </span>
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {BRAND.productName} · by {BRAND.developerName}
          </div>
        </div>

        <Link
          href="/profile/permissions"
          aria-label="Buddy AI permissions"
          title="Buddy AI Permissions & Undo History"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textDecoration: 'none',
          }}
        >
          <ShieldCheck size={15} />
        </Link>

        <button
          type="button"
          onClick={() => setLegendOpen(true)}
          aria-label="Verification badges info"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Info size={15} />
        </button>

        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          aria-label="Chat history"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <History size={15} />
        </button>

        <button
          type="button"
          onClick={startNewChat}
          aria-label="New chat"
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            border: 'none',
            background: 'var(--accent)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Plus size={16} />
        </button>
      </header>

      {/* ── 8 Switchable Modes + Language Row ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '8px 16px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-surface)',
          overflowX: 'auto',
          flexShrink: 0,
        }}
      >
        {BUDDY_MODES.map((m) => {
          const active = m.id === mode;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              style={{
                padding: '6px 11px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                border: `1px solid ${active ? m.accentHex : 'var(--border)'}`,
                background: active ? `${m.accentHex}1A` : 'var(--bg-elevated)',
                color: active ? m.accentHex : 'var(--text-secondary)',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {m.shortLabel}
            </button>
          );
        })}

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 4, flexShrink: 0 }}>
          <Languages size={13} color="var(--text-tertiary)" />
          <select
            aria-label="Response language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as BuddyLanguage)}
            style={{
              height: 29,
              borderRadius: 999,
              border: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              fontSize: 11,
              fontWeight: 600,
              padding: '0 8px',
              outline: 'none',
            }}
          >
            {BUDDY_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nativeLabel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Scrollable Chat Stream ── */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {messages.length === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 4 }}>
            {/* Welcome Card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 16,
                borderRadius: 18,
                background: 'linear-gradient(135deg, rgba(29,92,229,0.10) 0%, rgba(250,204,21,0.12) 100%)',
                border: '1px solid rgba(29,92,229,0.18)',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/characters/ai-buddy.webp"
                alt="Buddy AI"
                style={{ width: 68, height: 68, objectFit: 'contain', flexShrink: 0 }}
              />
              <div style={{ minWidth: 0 }}>
                <div className="font-display" style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                  {BRAND.tagline}
                </div>
                <p style={{ fontSize: 12.5, lineHeight: 1.45, color: 'var(--text-secondary)', margin: 0 }}>
                  {BRAND.welcomeMessage}
                </p>
              </div>
            </div>

            {!aiKeyReady && serverStatus && (
              <Link
                href="/profile/ai"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  color: 'var(--text-primary)',
                  fontSize: 12,
                  textDecoration: 'none',
                }}
              >
                <AlertCircle size={16} color="#D97706" style={{ flexShrink: 0 }} />
                <span>
                  Set <strong>OPENROUTER_API_KEY</strong> on the server or add an optional personal key in{' '}
                  <strong>Profile → AI Assistant</strong>.
                </span>
              </Link>
            )}

            {serverStatus && !serverStatus.knowledgeBaseConfigured && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  fontSize: 11.5,
                  color: 'var(--text-tertiary)',
                }}
              >
                <Shield size={14} color="var(--accent)" style={{ flexShrink: 0 }} />
                <span>
                  Institutional pgvector index awaiting Supabase credentials — live{' '}
                  <strong>sit.ac.in</strong> checks &amp; student tools remain active.
                </span>
              </div>
            )}

            {/* 6 Quick-Action Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {BUDDY_QUICK_ACTIONS.map((qa) => (
                <button
                  key={qa.id}
                  type="button"
                  onClick={() => sendMessage(qa.prompt, qa.mode)}
                  style={{
                    padding: '12px',
                    borderRadius: 16,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {qa.label}
                    </span>
                    <Sparkles size={13} color={qa.color} />
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{qa.subtitle}</span>
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10.5, color: 'var(--text-tertiary)', padding: '2px 2px 0' }}>
              <span>Built by {BRAND.developerName} · Not an official college app</span>
              <Link href="/admin/buddy" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>
                Admin Console
              </Link>
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
              gap: 5,
            }}
          >
            {msg.role === 'user' ? (
              <div
                style={{
                  maxWidth: '86%',
                  padding: '10px 14px',
                  borderRadius: '18px 18px 4px 18px',
                  background: 'var(--accent)',
                  color: '#FFFFFF',
                  fontSize: 13.5,
                  lineHeight: 1.48,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {msg.attachmentLabel && (
                  <div style={{ fontSize: 10.5, opacity: 0.88, marginBottom: 4, fontWeight: 600 }}>
                    📎 {msg.attachmentLabel}
                  </div>
                )}
                {msg.content}
              </div>
            ) : (
              <div
                style={{
                  width: '100%',
                  maxWidth: '96%',
                  padding: '12px 14px',
                  borderRadius: '18px 18px 18px 4px',
                  background: msg.isError ? 'rgba(239,68,68,0.08)' : 'var(--bg-surface)',
                  border: `1px solid ${msg.isError ? 'rgba(239,68,68,0.3)' : 'var(--border)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                  <VerificationBadge badgeId={msg.verificationBadge} />
                  {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                    <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                      {msg.toolsUsed.length} tool{msg.toolsUsed.length === 1 ? '' : 's'} used
                    </span>
                  )}
                </div>

                {msg.content ? (
                  msg.isError ? (
                    <div style={{ fontSize: 13, color: '#DC2626', display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{msg.content}</span>
                    </div>
                  ) : (
                    <BuddyMarkdown content={msg.content} />
                  )
                ) : (
                  <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
                    Buddy is checking sources &amp; thinking...
                  </div>
                )}

                {msg.partialFailures && msg.partialFailures.length > 0 && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '7px 10px',
                      borderRadius: 9,
                      background: 'rgba(245,158,11,0.1)',
                      border: '1px solid rgba(245,158,11,0.28)',
                      fontSize: 11,
                      color: '#B45309',
                    }}
                  >
                    <strong>Partial source status:</strong> {msg.partialFailures.join(' · ')}
                  </div>
                )}

                <BuddyRichCards
                  cards={msg.structuredCards}
                  onCompleteTask={handleCardCompleteTask}
                  onDisambiguate={(kind, taskId, label) =>
                    handleDisambiguate(msg.id, kind, taskId, label)
                  }
                />

                {msg.actionStates?.map((st) => (
                  <BuddyProposedActionCard
                    key={st.action.id}
                    state={st}
                    onConfirm={() => handleProposedAction(msg.id, st.action.id, true)}
                    onCancel={() => handleProposedAction(msg.id, st.action.id, false)}
                    onUndo={() => handleUndoAction(msg.id, st.action.id, st.result?.activityId)}
                  />
                ))}

                {/* Legacy pending confirmation-gated tool actions */}
                {msg.pendingActions?.map((action) => (
                  <div
                    key={action.id}
                    style={{
                      marginTop: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'rgba(var(--accent-rgb), 0.08)',
                      border: '1px solid rgba(var(--accent-rgb), 0.28)',
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
                      Confirm Action: {action.summary}
                    </div>
                    {action.status === 'pending' ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => handleConfirmAction(msg.id, action, true)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 8,
                            border: 'none',
                            background: 'var(--accent)',
                            color: '#FFFFFF',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <CheckCircle2 size={13} /> Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmAction(msg.id, action, false)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 8,
                            border: '1px solid var(--border)',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-secondary)',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: 11.5, fontWeight: 600, color: action.status === 'confirmed' ? '#0DA352' : 'var(--text-tertiary)' }}>
                        {action.status === 'confirmed' ? 'Confirmed and saved.' : 'Cancelled.'}
                      </div>
                    )}
                  </div>
                ))}

                <CitationCards citations={msg.citations} />

                {/* Action Bar */}
                {!msg.streaming && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: 8,
                      paddingTop: 7,
                      borderTop: '1px solid var(--border)',
                      flexWrap: 'wrap',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <button type="button" onClick={() => handleCopy(msg)} title="Copy" aria-label="Copy message" style={iconBtnStyle}>
                        {copiedId === msg.id ? <Check size={13} color="#0DA352" /> : <Copy size={13} />}
                      </button>
                      <button type="button" onClick={() => handleSaveNote(msg)} title="Save as Note" aria-label="Save as note" style={iconBtnStyle}>
                        {savedNoteId === msg.id ? <Check size={13} color="#0DA352" /> : <BookmarkPlus size={13} />}
                      </button>
                      <button type="button" onClick={() => handleReadAloud(msg)} title="Read aloud" aria-label="Read aloud" style={iconBtnStyle}>
                        {speakingId === msg.id ? <VolumeX size={13} color="var(--accent)" /> : <Volume2 size={13} />}
                      </button>
                      {msg.retryPrompt && (
                        <button type="button" onClick={() => sendMessage(msg.retryPrompt)} title="Regenerate" aria-label="Regenerate response" style={iconBtnStyle}>
                          <RotateCcw size={13} />
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <button
                        type="button"
                        onClick={() => handleFeedback(msg, 'up')}
                        aria-label="Helpful"
                        style={{ ...iconBtnStyle, color: msg.feedback === 'up' ? '#0DA352' : 'var(--text-tertiary)' }}
                      >
                        <ThumbsUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFeedback(msg, 'down')}
                        aria-label="Not helpful"
                        style={{ ...iconBtnStyle, color: msg.feedback === 'down' ? '#EA580C' : 'var(--text-tertiary)' }}
                      >
                        <ThumbsDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportTarget(msg)}
                        aria-label="Report incorrect answer"
                        style={{ ...iconBtnStyle, color: msg.feedback === 'report' ? '#DC2626' : 'var(--text-tertiary)' }}
                      >
                        <Flag size={13} />
                      </button>
                    </div>
                  </div>
                )}

                {msg.note && (
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 4 }}>{msg.note}</div>
                )}
              </div>
            )}
          </div>
        ))}

        <div ref={chatEndRef} />
      </div>

      {/* ── Attachment Preview Chip ── */}
      {attachmentLabel && (
        <div style={{ padding: '6px 16px 0', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              background: 'rgba(var(--accent-rgb), 0.12)',
              color: 'var(--accent)',
              fontSize: 11.5,
              fontWeight: 600,
            }}
          >
            {attachmentLabel}
            <button
              type="button"
              onClick={() => {
                setAttachmentLabel('');
                setAttachmentText('');
                setImageDataUrl('');
              }}
              aria-label="Remove attachment"
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', display: 'flex' }}
            >
              <X size={13} />
            </button>
          </span>
        </div>
      )}

      {/* ── Input Composer ── */}
      <div
        style={{
          padding: '10px 16px 12px',
          background: 'var(--bg-surface)',
          borderTop: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexShrink: 0,
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md,.csv,image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach PDF or image"
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: '1px solid var(--border)',
            background: 'var(--bg-elevated)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <Paperclip size={16} />
        </button>

        <button
          type="button"
          onClick={toggleVoiceInput}
          aria-label={listening ? 'Stop voice input' : 'Start voice input'}
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: `1px solid ${listening ? '#EF4444' : 'var(--border)'}`,
            background: listening ? 'rgba(239,68,68,0.12)' : 'var(--bg-elevated)',
            color: listening ? '#EF4444' : 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {listening ? <MicOff size={16} /> : <Mic size={16} />}
        </button>

        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder={`Ask ${BRAND.shortAssistantName} (${activeModeMeta.shortLabel})...`}
          style={{
            flex: 1,
            minHeight: 42,
            borderRadius: 999,
            border: '1px solid var(--border)',
            background: 'var(--bg-base)',
            padding: '0 14px',
            fontSize: 13.5,
            color: 'var(--text-primary)',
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
              width: 42,
              height: 42,
              borderRadius: '50%',
              border: 'none',
              background: '#EF4444',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Square size={15} fill="#FFFFFF" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={!input.trim()}
            aria-label="Send message"
            style={{
              width: 42,
              height: 42,
              borderRadius: '50%',
              border: 'none',
              background: input.trim() ? 'var(--accent)' : 'var(--bg-elevated)',
              color: input.trim() ? '#FFFFFF' : 'var(--text-tertiary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: input.trim() ? 'pointer' : 'not-allowed',
              flexShrink: 0,
            }}
          >
            <Send size={16} />
          </button>
        )}
      </div>

      {/* ── History Drawer ── */}
      {historyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={overlayStyle}
          onClick={() => setHistoryOpen(false)}
        >
          <div style={drawerStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong className="font-display" style={{ fontSize: 16 }}>Chat History</strong>
              <button type="button" onClick={() => setHistoryOpen(false)} style={iconBtnStyle} aria-label="Close history">
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', height: 38, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-base)', marginBottom: 10 }}>
              <Search size={14} color="var(--text-tertiary)" />
              <input
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search conversations..."
                style={{ flex: 1, background: 'none', border: 'none', outline: 'none', fontSize: 13, color: 'var(--text-primary)' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', flex: 1 }}>
              {filteredHistory.map((c) => (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1px solid ${c.id === activeId ? 'var(--accent)' : 'var(--border)'}`,
                    background: c.id === activeId ? 'rgba(var(--accent-rgb), 0.08)' : 'var(--bg-elevated)',
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    setActiveId(c.id);
                    setMode(c.mode || 'campus');
                    setHistoryOpen(false);
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {c.title}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)' }}>
                      {c.messages.length} msgs · {new Date(c.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteConversation(c.id);
                    }}
                    aria-label="Delete conversation"
                    style={iconBtnStyle}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Verification Badge Legend Modal ── */}
      {legendOpen && (
        <div role="dialog" aria-modal="true" style={overlayStyle} onClick={() => setLegendOpen(false)}>
          <div style={drawerStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong className="font-display" style={{ fontSize: 16 }}>Verification Badges</strong>
              <button type="button" onClick={() => setLegendOpen(false)} style={iconBtnStyle} aria-label="Close legend">
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(Object.keys(VERIFICATION_BADGES) as VerificationBadgeId[]).map((id) => (
                <div key={id} style={{ padding: 10, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
                  <VerificationBadge badgeId={id} />
                  <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
                    {VERIFICATION_BADGES[id].description}
                  </p>
                </div>
              ))}
            </div>
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 12, lineHeight: 1.45 }}>
              {BRAND.disclaimer}
            </p>
          </div>
        </div>
      )}

      {/* ── Incorrect Answer Report Modal ── */}
      {reportTarget && (
        <div role="dialog" aria-modal="true" style={overlayStyle} onClick={() => setReportTarget(null)}>
          <div style={drawerStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong className="font-display" style={{ fontSize: 16 }}>Report Incorrect Answer</strong>
              <button type="button" onClick={() => setReportTarget(null)} style={iconBtnStyle} aria-label="Close report">
                <X size={16} />
              </button>
            </div>
            <textarea
              value={reportComment}
              onChange={(e) => setReportComment(e.target.value)}
              placeholder="Briefly describe what looked wrong or outdated..."
              rows={4}
              style={{
                width: '100%',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--bg-base)',
                padding: 10,
                fontSize: 13,
                color: 'var(--text-primary)',
                outline: 'none',
                marginBottom: 10,
              }}
            />
            <button
              type="button"
              onClick={submitReport}
              style={{
                width: '100%',
                height: 42,
                borderRadius: 12,
                border: 'none',
                background: 'var(--accent)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              Submit Report to {BRAND.developerName}
            </button>
          </div>
        </div>
      )}

      {/* ── Toast Notification ── */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 136,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 14px',
            borderRadius: 999,
            background: '#0F172A',
            color: '#FFFFFF',
            fontSize: 12,
            fontWeight: 600,
            zIndex: 130,
            boxShadow: '0 8px 20px rgba(0,0,0,0.28)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

const iconBtnStyle: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: 8,
  border: 'none',
  background: 'transparent',
  color: 'var(--text-tertiary)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(7, 15, 36, 0.5)',
  backdropFilter: 'blur(3px)',
  zIndex: 110,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
};

const drawerStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: 440,
  maxHeight: '80dvh',
  background: 'var(--bg-surface)',
  borderRadius: 20,
  border: '1px solid var(--border)',
  padding: 16,
  display: 'flex',
  flexDirection: 'column',
  overflowY: 'auto',
};
