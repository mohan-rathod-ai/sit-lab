import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getClientKey,
  getSameOriginHeaders,
  isServerOpenRouterConfigured,
  resolveAppReferer,
  resolveOpenRouterKey,
  sanitizeModelId,
  validateChatMessages,
} from '@/lib/server-security';
import { isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import {
  BRAND,
  BUDDY_MODES,
  type BuddyLanguage,
  type BuddyModeId,
  type VerificationBadgeId,
} from '@/lib/buddy-constants';
import { buildProtectedSystemPrompt, detectPromptInjectionAttempt } from '@/lib/buddy-prompt';
import {
  OPENROUTER_FREE_FALLBACKS,
  approximateTokenCount,
  callOpenRouterCompletion,
  compactConversationHistory,
  getRuntimeProviderConfig,
  recordBuddyUsage,
  type OpenRouterMessage,
} from '@/lib/ai-provider';
import { executeBuddyTools, executeNamedToolCall, type MinimizedStudentSnapshot } from '@/lib/buddy-tools';
import {
  buildOpenRouterToolDefinitions,
  modelSupportsToolCalling,
  type BuddyProposedAction,
} from '@/lib/buddy-agent-registry';
import { sanitizePermissionsMap } from '@/lib/buddy-permissions';
import { extractDriveDocumentText, isValidDriveId } from '@/lib/google-drive-library';

const VALID_MODES = new Set<string>(BUDDY_MODES.map((m) => m.id));
const VALID_LANGS = new Set<string>(['auto', 'en', 'kn', 'hi', 'kn-en']);
const MAX_AGENT_ROUNDS = 3;

function dedupeActions(actions: BuddyProposedAction[]): BuddyProposedAction[] {
  const seen = new Set<string>();
  const out: BuddyProposedAction[] = [];
  for (const act of actions) {
    const key = act.idempotencyKey || `${act.toolName}:${JSON.stringify(act.payload)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(act);
  }
  return out;
}

function sanitizeStudentSnapshot(raw: unknown): MinimizedStudentSnapshot {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const safeStr = (v: unknown, max = 60) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
  const safeNum = (v: unknown, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined;
  return {
    firstName: safeStr(obj.firstName, 40),
    department: safeStr(obj.department, 60),
    semester: safeStr(obj.semester, 20),
    section: safeStr(obj.section, 10),
    group: safeStr(obj.group, 10),
    admissionBatch: safeStr(obj.admissionBatch, 20),
    targetAttendance: safeNum(obj.targetAttendance, 50, 100),
    lowAttendanceAlertThreshold: safeNum(obj.lowAttendanceAlertThreshold, 50, 100),
    focusDurationMinutes: safeNum(obj.focusDurationMinutes, 5, 180),
    theme: safeStr(obj.theme, 16),
    notificationsEnabled: typeof obj.notificationsEnabled === 'boolean' ? obj.notificationsEnabled : undefined,
    classReminderMinutes: safeNum(obj.classReminderMinutes, 1, 120),
    timetable: Array.isArray(obj.timetable) ? obj.timetable.slice(0, 50) : undefined,
    pendingTasks: Array.isArray(obj.pendingTasks) ? obj.pendingTasks.slice(0, 25) : undefined,
    allTasks: Array.isArray(obj.allTasks) ? obj.allTasks.slice(0, 60) : undefined,
    exams: Array.isArray(obj.exams) ? obj.exams.slice(0, 20) : undefined,
    pinnedNotes: Array.isArray(obj.pinnedNotes) ? obj.pinnedNotes.slice(0, 10) : undefined,
    notes: Array.isArray(obj.notes) ? obj.notes.slice(0, 30) : undefined,
    syllabusModules: Array.isArray(obj.syllabusModules) ? obj.syllabusModules.slice(0, 40) : undefined,
    attendanceTotals:
      obj.attendanceTotals && typeof obj.attendanceTotals === 'object' && !Array.isArray(obj.attendanceTotals)
        ? (obj.attendanceTotals as MinimizedStudentSnapshot['attendanceTotals'])
        : undefined,
    attendanceRecords: Array.isArray(obj.attendanceRecords) ? obj.attendanceRecords.slice(0, 120) : undefined,
    cgpaSemesters: Array.isArray(obj.cgpaSemesters) ? obj.cgpaSemesters.slice(0, 12) : undefined,
    customSubjects: Array.isArray(obj.customSubjects) ? obj.customSubjects.slice(0, 25) : undefined,
    studySessionCount: safeNum(obj.studySessionCount, 0, 10000),
    lastSubjectId: safeStr(obj.lastSubjectId, 24),
  };
}

function chooseVerificationBadge(bundle: {
  hasOfficialEvidence: boolean;
  hasLiveEvidence: boolean;
  hasCachedEvidence: boolean;
  unableToVerify: boolean;
}): VerificationBadgeId {
  if (bundle.hasOfficialEvidence) return 'official_verified';
  if (bundle.hasLiveEvidence) return 'live_checked';
  if (bundle.hasCachedEvidence) return 'cached_info';
  if (bundle.unableToVerify) return 'unable_to_verify';
  return 'general_guidance';
}

export async function GET(req: NextRequest) {
  return NextResponse.json(
    {
      serverKeyConfigured: isServerOpenRouterConfigured(),
      knowledgeBaseConfigured: isSupabaseAdminConfigured(),
      brand: BRAND,
    },
    { headers: getSameOriginHeaders(req) }
  );
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const headers = getSameOriginHeaders(req);
  const clientKey = getClientKey(req);
  const cfg = await getRuntimeProviderConfig();

  const rl = checkRateLimit(`buddy-chat:${clientKey}`, cfg.rateLimitPerMin, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Please retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400, headers });
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400, headers });
    }

    // Filter out any client-supplied 'system' role messages so prompt control stays strictly server-side
    const rawMessages = validateChatMessages(body?.messages);
    if (!rawMessages) {
      return NextResponse.json(
        { error: 'Please enter a valid message.' },
        { status: 400, headers }
      );
    }
    const safeConversation = rawMessages.filter((m) => m.role === 'user' || m.role === 'assistant');
    if (safeConversation.length === 0) {
      return NextResponse.json({ error: 'Please enter a message to ask Buddy AI.' }, { status: 400, headers });
    }

    const latestUserMessage = [...safeConversation].reverse().find((m) => m.role === 'user')?.content ?? '';
    const mode: BuddyModeId =
      typeof body?.mode === 'string' && VALID_MODES.has(body.mode) ? (body.mode as BuddyModeId) : 'campus';
    const language: BuddyLanguage =
      typeof body?.language === 'string' && VALID_LANGS.has(body.language)
        ? (body.language as BuddyLanguage)
        : 'auto';

    // Handle blatant prompt injection attempts safely without calling upstream LLM unnecessarily
    if (detectPromptInjectionAttempt(latestUserMessage)) {
      const safeRefusal =
        "I can't ignore my safety rules, reveal internal prompts or keys, or impersonate SIT college authorities. I'm **Buddy AI** by Team Gorkodi — ask me anything about SIT rules, exams, attendance, study plans, or notes and I'll be happy to help!";
      return NextResponse.json(
        {
          content: safeRefusal,
          modelUsed: 'server-safety-guard',
          verificationBadge: 'general_guidance',
          citations: [],
          toolsUsed: [],
          pendingActions: [],
        },
        { headers }
      );
    }

    const resolved = resolveOpenRouterKey(body?.apiKey);
    if (!resolved.key) {
      return NextResponse.json(
        { error: resolved.error, needsKey: true },
        { status: 401, headers }
      );
    }

    const studentSnapshot = sanitizeStudentSnapshot(body?.studentContext);
    const permissions = sanitizePermissionsMap(body?.permissions);
    const toolBundle = await executeBuddyTools({
      query: latestUserMessage,
      mode,
      student: studentSnapshot,
      permissions,
      apiKey: resolved.key,
    });

    const verificationBadge = chooseVerificationBadge(toolBundle);

    let attachmentText =
      typeof body?.attachmentText === 'string' && body.attachmentText.trim()
        ? body.attachmentText.trim().slice(0, 5000)
        : undefined;

    // Optional on-demand Academic Library document extraction (never fabricates unread content)
    const libraryFileId = typeof body?.libraryFileId === 'string' ? body.libraryFileId.trim() : '';
    if (libraryFileId && isValidDriveId(libraryFileId)) {
      const extracted = await extractDriveDocumentText(libraryFileId);
      if (extracted.ok && !extracted.isScannedOrEmpty && extracted.text) {
        attachmentText = [
          `Academic Library Document: "${extracted.title}" (${extracted.webViewLink})`,
          extracted.pageCount ? `Total pages: ${extracted.pageCount}` : '',
          'Cite exact [Page N] markers when referencing specific sections.',
          extracted.text.slice(0, 12_000),
          attachmentText || '',
        ]
          .filter(Boolean)
          .join('\n\n');
        toolBundle.citations.unshift({
          id: `lib_doc_${extracted.fileId}`,
          title: extracted.title,
          url: extracted.webViewLink,
          verificationStatus: 'local',
          excerpt: extracted.pageCount ? `${extracted.pageCount} pages read on demand` : 'Document text read on demand',
        });
      } else {
        return NextResponse.json(
          {
            error:
              extracted.notice ||
              extracted.error ||
              'Unable to read this document automatically. Open it directly in Google Drive to inspect it.',
          },
          { status: 422, headers }
        );
      }
    }

    const studentSummaryLines = [
      studentSnapshot.firstName ? `First name: ${studentSnapshot.firstName}` : '',
      studentSnapshot.department ? `Department: ${studentSnapshot.department}` : '',
      studentSnapshot.semester ? `Semester: ${studentSnapshot.semester}` : '',
      studentSnapshot.section ? `Section: ${studentSnapshot.section}` : '',
      studentSnapshot.group ? `Lab group: ${studentSnapshot.group}` : '',
      typeof studentSnapshot.targetAttendance === 'number'
        ? `Personal attendance goal: ${studentSnapshot.targetAttendance}% (official SIT minimum: 85%)`
        : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const { summaryNote, recent } = compactConversationHistory(safeConversation, 10);

    const protectedSystemPrompt = await buildProtectedSystemPrompt({
      mode,
      language,
      studentContextSummary: [studentSummaryLines, summaryNote ? `Earlier chat recap: ${summaryNote}` : '']
        .filter(Boolean)
        .join('\n'),
      toolContextBlock: toolBundle.toolContextText || undefined,
      ragContextBlock: toolBundle.ragContextText || undefined,
      attachmentContextBlock: attachmentText,
    });

    // Optional validated image attachment (<= 2.5MB data URL)
    const imageDataUrl =
      typeof body?.imageDataUrl === 'string' &&
      /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(body.imageDataUrl) &&
      body.imageDataUrl.length < 3_500_000
        ? body.imageDataUrl
        : null;

    const messagesForProvider: OpenRouterMessage[] = [
      { role: 'system', content: protectedSystemPrompt },
      ...recent.map((m, idx) => {
        const isLastUser = idx === recent.length - 1 && m.role === 'user';
        if (isLastUser && imageDataUrl) {
          return {
            role: 'user' as const,
            content: [
              { type: 'text' as const, text: m.content },
              { type: 'image_url' as const, image_url: { url: imageDataUrl } },
            ],
          };
        }
        return { role: m.role, content: m.content };
      }),
    ];

    const modeMeta = BUDDY_MODES.find((m) => m.id === mode);
    const defaultModel = modeMeta?.useReasoningModel ? cfg.reasoningModel : cfg.fastModel;
    const requestedModel = sanitizeModelId(body?.model, defaultModel);
    const wantStream = Boolean(body?.stream);
    const isFreeModel = requestedModel.endsWith(':free');
    const useWebPlugin = cfg.enableWebSearch && toolBundle.toolsUsed.includes('search_official_website');

    const referer = resolveAppReferer(req);

    const canUseToolCalling = !wantStream && modelSupportsToolCalling(requestedModel);
    const toolDefs = canUseToolCalling ? buildOpenRouterToolDefinitions() : undefined;
    let agentMode: 'tool_calling' | 'intent_router' = 'intent_router';
    let modelUsed = requestedModel;
    let note: string | undefined;
    let result: Awaited<ReturnType<typeof callOpenRouterCompletion>>;

    const isFallbackable = (status?: number) => !status || status === 404 || status === 503 || status === 429;

    if (canUseToolCalling && toolDefs && toolDefs.length > 0) {
      const loopMessages: OpenRouterMessage[] = [...messagesForProvider];
      let latestRes = await callOpenRouterCompletion({
        apiKey: resolved.key,
        model: requestedModel,
        messages: loopMessages,
        maxTokens: cfg.maxTokens,
        stream: false,
        useWebPlugin,
        referer,
        tools: toolDefs,
        toolChoice: 'auto',
      });

      if (latestRes.ok && latestRes.toolCalls && latestRes.toolCalls.length > 0) {
        agentMode = 'tool_calling';
        for (let round = 0; round < MAX_AGENT_ROUNDS; round++) {
          const pendingCalls = latestRes.toolCalls ?? [];
          if (pendingCalls.length === 0) break;

          loopMessages.push({
            role: 'assistant',
            content: latestRes.content ?? null,
            tool_calls: pendingCalls,
          });

          for (const call of pendingCalls.slice(0, 6)) {
            const toolOut = await executeNamedToolCall({
              name: call.function.name,
              rawArgs: call.function.arguments || '{}',
              student: studentSnapshot,
              permissions,
              apiKey: resolved.key,
              bundle: toolBundle,
            });
            loopMessages.push({
              role: 'tool',
              tool_call_id: call.id,
              name: call.function.name,
              content: toolOut.output.slice(0, 3500),
            });
          }

          latestRes = await callOpenRouterCompletion({
            apiKey: resolved.key,
            model: requestedModel,
            messages: loopMessages,
            maxTokens: cfg.maxTokens,
            stream: false,
            useWebPlugin: false,
            referer,
            tools: toolDefs,
            toolChoice: round === MAX_AGENT_ROUNDS - 1 ? 'none' : 'auto',
          });

          if (!latestRes.ok || !latestRes.toolCalls || latestRes.toolCalls.length === 0) {
            break;
          }
        }
        result = latestRes;
      } else if (!latestRes.ok && (latestRes.status === 400 || latestRes.status === 422)) {
        // Fallback gracefully if upstream model rejects OpenRouter tools parameter
        result = await callOpenRouterCompletion({
          apiKey: resolved.key,
          model: requestedModel,
          messages: messagesForProvider,
          maxTokens: cfg.maxTokens,
          stream: false,
          useWebPlugin,
          referer,
        });
      } else {
        result = latestRes;
      }
    } else {
      result = await callOpenRouterCompletion({
        apiKey: resolved.key,
        model: requestedModel,
        messages: messagesForProvider,
        maxTokens: cfg.maxTokens,
        stream: wantStream,
        useWebPlugin,
        referer,
      });
    }

    // Deduplicate toolsUsed and proposedActions after any multi-round function calling
    toolBundle.toolsUsed = Array.from(new Set(toolBundle.toolsUsed));
    toolBundle.proposedActions = dedupeActions(toolBundle.proposedActions);

    if (!result.ok && isFreeModel && isFallbackable(result.status)) {
      for (const fallback of OPENROUTER_FREE_FALLBACKS.filter((m) => m !== requestedModel)) {
        const fb = await callOpenRouterCompletion({
          apiKey: resolved.key,
          model: fallback,
          messages: messagesForProvider,
          maxTokens: cfg.maxTokens,
          stream: wantStream,
          useWebPlugin: false,
          referer,
        });
        if (fb.ok) {
          result = fb;
          modelUsed = fallback;
          note = `Switched to ${fallback.split('/').pop()}`;
          break;
        }
        if (fb.status === 401 || fb.status === 403) {
          result = fb;
          break;
        }
      }
    }

    const approxPromptTokens = approximateTokenCount(
      protectedSystemPrompt + safeConversation.map((m) => m.content).join(' ')
    );

    if (result.ok && wantStream && result.response?.body) {
      const upstream = result.response.body;
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();

      const stream = new ReadableStream({
        async start(controller) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                meta: true,
                modelUsed,
                note,
                keySource: resolved.source,
                verificationBadge,
                citations: toolBundle.citations,
                toolsUsed: toolBundle.toolsUsed,
                pendingActions: toolBundle.pendingActions,
                proposedActions: toolBundle.proposedActions,
                structuredCards: toolBundle.structuredCards,
                partialFailures: toolBundle.partialFailures,
                agentMode,
              })}\n\n`
            )
          );

          const reader = upstream.getReader();
          let buffer = '';
          let fullReply = '';
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() ?? '';
              for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line.startsWith('data:')) continue;
                const payload = line.slice(5).trim();
                if (payload === '[DONE]') {
                  controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                  continue;
                }
                try {
                  const parsed = JSON.parse(payload);
                  const delta = parsed.choices?.[0]?.delta?.content;
                  if (typeof delta === 'string' && delta.length > 0) {
                    fullReply += delta;
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`));
                  }
                } catch {
                  // Ignore non-JSON SSE keepalive
                }
              }
            }
          } catch {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ error: 'Stream interrupted.' })}\n\n`)
            );
          } finally {
            void recordBuddyUsage({
              clientKey,
              mode,
              language,
              modelUsed,
              keySource: resolved.source,
              verificationBadge,
              promptTokens: approxPromptTokens,
              completionTokens: approximateTokenCount(fullReply),
              latencyMs: Date.now() - startedAt,
              toolsUsed: toolBundle.toolsUsed,
            });
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
          }
        },
      });

      return new NextResponse(stream, {
        headers: {
          ...headers,
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }

    if (result.ok && result.content) {
      void recordBuddyUsage({
        clientKey,
        mode,
        language,
        modelUsed,
        keySource: resolved.source,
        verificationBadge,
        promptTokens: result.usage?.promptTokens || approxPromptTokens,
        completionTokens: result.usage?.completionTokens || approximateTokenCount(result.content),
        latencyMs: Date.now() - startedAt,
        toolsUsed: toolBundle.toolsUsed,
      });

      return NextResponse.json(
        {
          content: result.content,
          modelUsed,
          note,
          keySource: resolved.source,
          verificationBadge,
          citations: toolBundle.citations,
          toolsUsed: toolBundle.toolsUsed,
          pendingActions: toolBundle.pendingActions,
          proposedActions: toolBundle.proposedActions,
          structuredCards: toolBundle.structuredCards,
          partialFailures: toolBundle.partialFailures,
          agentMode,
        },
        { headers }
      );
    }

    if (result.status === 401 || result.status === 403) {
      return NextResponse.json(
        { error: result.error || 'Invalid or expired OpenRouter API key. Update it in Profile -> AI Assistant.' },
        { status: 401, headers }
      );
    }

    if (isFreeModel && isFallbackable(result.status)) {
      return NextResponse.json(
        { error: 'Buddy AI free models are busy right now. Please retry in a moment or select openai/gpt-4o in Profile -> AI Assistant.' },
        { status: 503, headers }
      );
    }

    return NextResponse.json(
      { error: result.error || 'Buddy AI request failed. Please try again.' },
      { status: result.status && result.status >= 400 ? result.status : 500, headers }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ error: message }, { status: 500, headers });
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
