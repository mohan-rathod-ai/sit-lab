'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Shield,
  ArrowLeft,
  RefreshCw,
  LogOut,
  CheckCircle2,
  XCircle,
  Plus,
  Upload,
  AlertCircle,
  Database,
  Activity,
  FileText,
  Sliders,
  MessageSquare,
  Bell,
  Lock,
  Loader2,
  FolderOpen,
} from 'lucide-react';
import { getAdminAuthClient } from '@/lib/supabase-auth-client';
import { isSupabaseConfigured } from '@/lib/supabase';
import { BRAND } from '@/lib/buddy-constants';

interface OverviewPayload {
  admin: { id: string; email: string; role: string };
  sources: Array<{
    id: string;
    url: string;
    title: string;
    category: string;
    source_type: string;
    crawl_frequency: string;
    last_status: string;
    last_checked_at: string | null;
    last_error: string | null;
    enabled: boolean;
  }>;
  documents: Array<{
    id: string;
    title: string;
    canonical_url: string;
    category: string;
    academic_year: string | null;
    batch: string | null;
    version: number;
    is_current: boolean;
    verification_status: string;
    last_checked_at: string;
  }>;
  ingestionLogs: Array<{
    id: string;
    run_type: string;
    status: string;
    diff_summary: string | null;
    error_message: string | null;
    chunks_created: number;
    duration_ms: number | null;
    started_at: string;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    summary: string;
    source_url: string;
    impact_level: string;
    approval_status: string;
    fetched_at: string;
  }>;
  config: {
    brand_name: string;
    assistant_name: string;
    developer_name: string;
    tagline: string;
    fast_model: string;
    reasoning_model: string;
    embedding_model: string;
    enable_web_search: boolean;
    rate_limit_per_min: number;
    max_tokens: number;
    features: Record<string, boolean>;
  } | null;
  promptVersions: Array<{
    id: string;
    version: number;
    label: string;
    prompt_text: string;
    is_active: boolean;
    created_at: string;
  }>;
  feedback: Array<{
    id: string;
    rating: string;
    category: string;
    comment: string | null;
    user_query: string | null;
    assistant_excerpt: string | null;
    resolved: boolean;
    created_at: string;
  }>;
  usageSummary: {
    requestsSampled: number;
    totalTokens: number;
    totalEstimatedCostUsd: number;
    avgLatencyMs: number;
  };
  auditLogs: Array<{
    id: string;
    actor_email: string | null;
    action: string;
    resource_type: string;
    created_at: string;
  }>;
}

type AdminTab = 'sources' | 'updates' | 'config' | 'feedback' | 'logs';

export default function BuddyAdminConsolePage() {
  const [supabaseReady] = useState(() => isSupabaseConfigured());
  const [token, setToken] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(() => isSupabaseConfigured());
  const [authError, setAuthError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('sources');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Forms
  const [newSrcUrl, setNewSrcUrl] = useState('');
  const [newSrcTitle, setNewSrcTitle] = useState('');
  const [newSrcCategory, setNewSrcCategory] = useState('regulations');
  const [newSrcType, setNewSrcType] = useState<'webpage' | 'pdf'>('webpage');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadBatch, setUploadBatch] = useState('');
  const [uploadContent, setUploadContent] = useState('');
  const [promptLabel, setPromptLabel] = useState('');
  const [promptText, setPromptText] = useState('');
  const [cfgFastModel, setCfgFastModel] = useState('');
  const [cfgReasoningModel, setCfgReasoningModel] = useState('');
  const [cfgRateLimit, setCfgRateLimit] = useState(24);
  const [cfgWebSearch, setCfgWebSearch] = useState(false);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 2800);
  };

  const fetchOverview = useCallback(async (accessToken: string) => {
    setLoadingData(true);
    setOverviewError(null);
    try {
      const res = await fetch('/api/admin/buddy/overview', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        setOverview(null);
        setOverviewError(json?.error || `HTTP ${res.status}`);
        return;
      }
      setOverview(json);
      if (json.config) {
        setCfgFastModel(json.config.fast_model || '');
        setCfgReasoningModel(json.config.reasoning_model || '');
        setCfgRateLimit(Number(json.config.rate_limit_per_min) || 24);
        setCfgWebSearch(Boolean(json.config.enable_web_search));
      }
    } catch {
      setOverviewError('Network error loading Team Gorkodi Console.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!supabaseReady) return;
    const client = getAdminAuthClient();
    if (!client) return;
    let active = true;
    client.auth.getSession().then(({ data }) => {
      if (!active) return;
      const accessToken = data.session?.access_token ?? null;
      setToken(accessToken);
      setAuthLoading(false);
      if (accessToken) {
        fetchOverview(accessToken);
      }
    });
    return () => {
      active = false;
    };
  }, [supabaseReady, fetchOverview]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const client = getAdminAuthClient();
    if (!client) return;
    setAuthLoading(true);
    const { data, error } = await client.auth.signInWithPassword({
      email: authEmail.trim(),
      password: authPassword,
    });
    setAuthLoading(false);
    if (error || !data.session) {
      setAuthError(error?.message || 'Sign in failed.');
      return;
    }
    setToken(data.session.access_token);
    fetchOverview(data.session.access_token);
  };

  const handleSignOut = async () => {
    const client = getAdminAuthClient();
    await client?.auth.signOut();
    setToken(null);
    setOverview(null);
    setOverviewError(null);
  };

  const callAction = async (payload: Record<string, unknown>, key: string, successMsg: string) => {
    if (!token) return;
    setBusyAction(key);
    try {
      const res = await fetch('/api/admin/buddy/actions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        flash(json?.error || 'Action failed');
        return;
      }
      flash(successMsg);
      await fetchOverview(token);
    } finally {
      setBusyAction(null);
    }
  };

  const triggerIngest = async (sourceId?: string) => {
    if (!token) return;
    setBusyAction(sourceId ? `ingest_${sourceId}` : 'ingest_all');
    try {
      const res = await fetch('/api/knowledge/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(sourceId ? { sourceId } : {}),
      });
      const json = await res.json();
      if (!res.ok) {
        flash(json?.error || 'Ingestion failed');
        return;
      }
      flash(`Sync completed (${json.results?.length ?? 0} source(s))`);
      await fetchOverview(token);
    } finally {
      setBusyAction(null);
    }
  };

  const submitDocumentUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusyAction('upload');
    try {
      const res = await fetch('/api/knowledge/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: 'upload',
          title: uploadTitle,
          batch: uploadBatch || undefined,
          category: 'regulations',
          content: uploadContent,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        flash(json?.error || 'Upload failed');
        return;
      }
      setUploadTitle('');
      setUploadBatch('');
      setUploadContent('');
      flash(`Document indexed (${json.chunksCreated ?? 0} chunks)`);
      await fetchOverview(token);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div style={{ maxWidth: 840, margin: '0 auto', padding: '16px 16px 96px' }}>
      {/* Header */}
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <Link
          href="/buddy"
          aria-label="Back to Buddy AI"
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArrowLeft size={16} />
        </Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="font-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
            {BRAND.developerName} Admin Console
          </h1>
          <p style={{ fontSize: 11.5, color: 'var(--text-tertiary)', margin: 0 }}>
            {BRAND.assistantName} knowledge base, sync, prompts &amp; moderation
          </p>
        </div>
        <Link
          href="/admin/library"
          style={{
            height: 34,
            padding: '0 10px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            color: 'var(--accent)',
            fontSize: 12,
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            textDecoration: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <FolderOpen size={13} /> Library Console
        </Link>
        {token && (
          <button
            type="button"
            onClick={handleSignOut}
            style={{
              height: 34,
              padding: '0 10px',
              borderRadius: 10,
              border: '1px solid var(--border)',
              background: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
              fontSize: 12,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
            }}
          >
            <LogOut size={13} /> Sign out
          </button>
        )}
      </header>

      {/* Unconfigured Supabase Notice */}
      {!supabaseReady && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <Lock size={20} color="#D97706" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
                Supabase Auth Required (Unconfigured)
              </h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 6 }}>
                This console enforces <strong>Supabase Auth role checks only</strong> — no passcode fallback exists. To enable it:
              </p>
              <ol style={{ fontSize: 12.5, color: 'var(--text-secondary)', paddingLeft: 18, lineHeight: 1.6 }}>
                <li>Set <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and server-only <code>SUPABASE_SERVICE_ROLE_KEY</code>.</li>
                <li>Run the <code>lib/supabase-migrations-buddy.sql</code> migration in the Supabase SQL Editor.</li>
                <li>Assign your Supabase Auth user an <code>admin</code> row inside <code>public.user_roles</code>.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Auth Gate */}
      {supabaseReady && !token && (
        <form onSubmit={handleSignIn} style={{ ...cardStyle, maxWidth: 420, margin: '24px auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Shield size={18} color="var(--accent)" />
            <h2 className="font-display" style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
              Administrator Sign In
            </h2>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
            Sign in with your Supabase Auth account holding an <strong>admin</strong> or <strong>editor</strong> role in <code>public.user_roles</code>.
          </p>
          {authError && (
            <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', color: '#DC2626', fontSize: 12, marginBottom: 10 }}>
              {authError}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="email"
              required
              placeholder="admin@example.com"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              style={inputStyle}
            />
            <input
              type="password"
              required
              placeholder="Password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              style={inputStyle}
            />
            <button type="submit" disabled={authLoading} style={primaryBtnStyle}>
              {authLoading ? 'Signing in...' : 'Sign in securely'}
            </button>
          </div>
        </form>
      )}

      {/* Authenticated but missing role / server error */}
      {supabaseReady && token && overviewError && !overview && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#DC2626', marginBottom: 6 }}>
            <AlertCircle size={17} />
            <strong>Access Restricted</strong>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{overviewError}</p>
        </div>
      )}

      {/* Loading */}
      {loadingData && !overview && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
          <Loader2 size={24} className="animate-spin" color="var(--accent)" />
        </div>
      )}

      {/* Authenticated Admin Dashboard */}
      {overview && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Stats Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
            {[
              { label: 'Sources', value: overview.sources.length },
              { label: 'Documents', value: overview.documents.length },
              { label: 'Pending Updates', value: overview.announcements.filter((a) => a.approval_status === 'pending').length },
              { label: 'Est. Cost (USD)', value: `$${overview.usageSummary.totalEstimatedCostUsd.toFixed(4)}` },
            ].map((s) => (
              <div key={s.label} style={{ ...cardStyle, padding: 12 }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', fontWeight: 600 }}>{s.label}</div>
                <div className="tabular-nums font-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          {/* Tab Strip */}
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
            {[
              { id: 'sources' as const, label: 'Sources & Docs', icon: <Database size={13} /> },
              { id: 'updates' as const, label: 'Announcements', icon: <Bell size={13} /> },
              { id: 'config' as const, label: 'Models & Prompts', icon: <Sliders size={13} /> },
              { id: 'feedback' as const, label: 'Feedback', icon: <MessageSquare size={13} /> },
              { id: 'logs' as const, label: 'Logs & Audit', icon: <Activity size={13} /> },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '8px 12px',
                  borderRadius: 999,
                  border: `1px solid ${activeTab === tab.id ? 'var(--accent)' : 'var(--border)'}`,
                  background: activeTab === tab.id ? 'rgba(var(--accent-rgb), 0.12)' : 'var(--bg-surface)',
                  color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
                  fontSize: 12,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>

          {/* Sources & Upload */}
          {activeTab === 'sources' && (
            <>
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
                    Approved sit.ac.in Sources
                  </h2>
                  <button
                    type="button"
                    onClick={() => triggerIngest()}
                    disabled={busyAction === 'ingest_all'}
                    style={{ ...secondaryBtnStyle, gap: 5 }}
                  >
                    <RefreshCw size={13} className={busyAction === 'ingest_all' ? 'animate-spin' : ''} />
                    Sync all
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {overview.sources.map((src) => (
                    <div key={src.id} style={{ padding: 10, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{src.title}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {src.category} · {src.crawl_frequency} · {src.last_status}
                        </div>
                        {src.last_error && (
                          <div style={{ fontSize: 10.5, color: '#DC2626', marginTop: 2 }}>{src.last_error}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerIngest(src.id)}
                        style={secondaryBtnStyle}
                        disabled={busyAction === `ingest_${src.id}`}
                      >
                        <RefreshCw size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          callAction(
                            { action: 'toggle_source', id: src.id, enabled: !src.enabled },
                            `toggle_${src.id}`,
                            src.enabled ? 'Source disabled' : 'Source enabled'
                          )
                        }
                        style={secondaryBtnStyle}
                      >
                        {src.enabled ? 'Disable' : 'Enable'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div style={cardStyle}>
                <h3 className="font-display" style={{ fontSize: 14.5, fontWeight: 700, margin: '0 0 10px' }}>
                  <Plus size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Add Official Source
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                  <input placeholder="https://sit.ac.in/..." value={newSrcUrl} onChange={(e) => setNewSrcUrl(e.target.value)} style={inputStyle} />
                  <input placeholder="Source title" value={newSrcTitle} onChange={(e) => setNewSrcTitle(e.target.value)} style={inputStyle} />
                  <select value={newSrcCategory} onChange={(e) => setNewSrcCategory(e.target.value)} style={inputStyle}>
                    {['regulations', 'academics', 'exams', 'attendance', 'students', 'circulars', 'calendar', 'placements', 'scholarships'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select value={newSrcType} onChange={(e) => setNewSrcType(e.target.value as 'webpage' | 'pdf')} style={inputStyle}>
                    <option value="webpage">Webpage</option>
                    <option value="pdf">PDF Document</option>
                  </select>
                </div>
                <button
                  type="button"
                  style={{ ...primaryBtnStyle, marginTop: 10 }}
                  onClick={() =>
                    callAction(
                      { action: 'add_source', url: newSrcUrl, title: newSrcTitle, category: newSrcCategory, sourceType: newSrcType },
                      'add_source',
                      'Source added to allowlist'
                    )
                  }
                >
                  Add Source
                </button>
              </div>

              <form onSubmit={submitDocumentUpload} style={cardStyle}>
                <h3 className="font-display" style={{ fontSize: 14.5, fontWeight: 700, margin: '0 0 10px' }}>
                  <Upload size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Upload Verified Document Text
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input required placeholder="Document title" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} style={inputStyle} />
                  <input placeholder="Batch / Academic Year (e.g. 2026-27)" value={uploadBatch} onChange={(e) => setUploadBatch(e.target.value)} style={inputStyle} />
                  <textarea required rows={4} placeholder="Paste verified text or Markdown regulations..." value={uploadContent} onChange={(e) => setUploadContent(e.target.value)} style={inputStyle} />
                  <button type="submit" disabled={busyAction === 'upload'} style={primaryBtnStyle}>
                    {busyAction === 'upload' ? 'Chunking & Embedding...' : 'Index into pgvector'}
                  </button>
                </div>
              </form>
            </>
          )}

          {/* Announcements Moderation */}
          {activeTab === 'updates' && (
            <div style={cardStyle}>
              <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700, margin: '0 0 10px' }}>
                Campus Announcement Queue
              </h2>
              {overview.announcements.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>No announcements recorded yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {overview.announcements.map((a) => (
                    <div key={a.id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong style={{ fontSize: 13 }}>{a.title}</strong>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: a.approval_status === 'approved' ? '#0DA352' : a.approval_status === 'rejected' ? '#DC2626' : '#D97706' }}>
                          {a.approval_status}
                        </span>
                      </div>
                      <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '5px 0 8px' }}>{a.summary}</p>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" onClick={() => callAction({ action: 'moderate_announcement', id: a.id, approvalStatus: 'approved' }, `app_${a.id}`, 'Announcement approved')} style={secondaryBtnStyle}>
                          <CheckCircle2 size={13} color="#0DA352" /> Approve
                        </button>
                        <button type="button" onClick={() => callAction({ action: 'moderate_announcement', id: a.id, approvalStatus: 'rejected' }, `rej_${a.id}`, 'Announcement rejected')} style={secondaryBtnStyle}>
                          <XCircle size={13} color="#DC2626" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Model & Prompt Config */}
          {activeTab === 'config' && (
            <>
              <div style={cardStyle}>
                <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700, margin: '0 0 10px' }}>
                  OpenRouter Routing &amp; Rate Limits
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={labelStyle}>Fast model</label>
                  <input value={cfgFastModel} onChange={(e) => setCfgFastModel(e.target.value)} style={inputStyle} />
                  <label style={labelStyle}>Reasoning model</label>
                  <input value={cfgReasoningModel} onChange={(e) => setCfgReasoningModel(e.target.value)} style={inputStyle} />
                  <label style={labelStyle}>Rate limit (requests / min / client)</label>
                  <input type="number" min={5} max={120} value={cfgRateLimit} onChange={(e) => setCfgRateLimit(Number(e.target.value))} style={inputStyle} />
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    <input type="checkbox" checked={cfgWebSearch} onChange={(e) => setCfgWebSearch(e.target.checked)} />
                    Enable OpenRouter web search plugin (higher token cost)
                  </label>
                  <button
                    type="button"
                    style={primaryBtnStyle}
                    onClick={() =>
                      callAction(
                        {
                          action: 'update_config',
                          fastModel: cfgFastModel,
                          reasoningModel: cfgReasoningModel,
                          rateLimitPerMin: cfgRateLimit,
                          enableWebSearch: cfgWebSearch,
                        },
                        'save_cfg',
                        'Configuration updated'
                      )
                    }
                  >
                    Save Configuration
                  </button>
                </div>
              </div>

              <div style={cardStyle}>
                <h3 className="font-display" style={{ fontSize: 14.5, fontWeight: 700, margin: '0 0 8px' }}>
                  <FileText size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Versioned Prompt Addendum
                </h3>
                <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 8 }}>
                  Core safety &amp; prompt-injection protections stay locked server-side and cannot be removed.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input placeholder="Version label (e.g. Even Sem 2027 guidance)" value={promptLabel} onChange={(e) => setPromptLabel(e.target.value)} style={inputStyle} />
                  <textarea rows={3} placeholder="Campus-specific instructions addendum..." value={promptText} onChange={(e) => setPromptText(e.target.value)} style={inputStyle} />
                  <button
                    type="button"
                    style={primaryBtnStyle}
                    onClick={() =>
                      callAction(
                        { action: 'create_prompt_version', label: promptLabel, promptText, activate: true },
                        'new_prompt',
                        'New prompt version activated'
                      )
                    }
                  >
                    Save &amp; Activate Version
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Feedback */}
          {activeTab === 'feedback' && (
            <div style={cardStyle}>
              <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700, margin: '0 0 10px' }}>
                Student Feedback &amp; Reports
              </h2>
              {overview.feedback.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>No feedback submitted yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {overview.feedback.map((f) => (
                    <div key={f.id} style={{ padding: 10, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <strong>{f.rating.toUpperCase()} · {f.category}</strong>
                        <button
                          type="button"
                          onClick={() => callAction({ action: 'resolve_feedback', id: f.id, resolved: !f.resolved }, `res_${f.id}`, 'Updated')}
                          style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer' }}
                        >
                          {f.resolved ? 'Resolved' : 'Mark resolved'}
                        </button>
                      </div>
                      {f.comment && <p style={{ fontSize: 12.5, margin: '4px 0' }}>{f.comment}</p>}
                      {f.assistant_excerpt && <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: 0 }}>{f.assistant_excerpt}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Logs & Audit */}
          {activeTab === 'logs' && (
            <>
              <div style={cardStyle}>
                <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700, margin: '0 0 10px' }}>
                  Recent Ingestion Runs
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {overview.ingestionLogs.map((l) => (
                    <div key={l.id} style={{ fontSize: 12, padding: 8, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
                      <strong>{l.status.toUpperCase()}</strong> ({l.run_type}) · {l.chunks_created} chunks · {l.duration_ms ?? 0}ms
                      {l.diff_summary && <div style={{ color: 'var(--text-secondary)' }}>{l.diff_summary}</div>}
                      {l.error_message && <div style={{ color: '#DC2626' }}>{l.error_message}</div>}
                    </div>
                  ))}
                </div>
              </div>
              <div style={cardStyle}>
                <h3 className="font-display" style={{ fontSize: 14.5, fontWeight: 700, margin: '0 0 8px' }}>
                  Admin Audit Log
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {overview.auditLogs.map((a) => (
                    <div key={a.id} style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--text-primary)' }}>{a.action}</strong> on {a.resource_type} by {a.actor_email || 'admin'} · {new Date(a.created_at).toLocaleString()}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 84,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 14px',
            borderRadius: 999,
            background: '#0F172A',
            color: '#FFFFFF',
            fontSize: 12,
            fontWeight: 600,
            zIndex: 130,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  background: 'var(--bg-surface)',
  borderRadius: 18,
  border: '1px solid var(--border)',
  padding: 16,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 40,
  padding: '8px 12px',
  borderRadius: 10,
  border: '1px solid var(--border)',
  background: 'var(--bg-base)',
  color: 'var(--text-primary)',
  fontSize: 13,
  outline: 'none',
};

const labelStyle: React.CSSProperties = {
  fontSize: 11.5,
  fontWeight: 700,
  color: 'var(--text-secondary)',
};

const primaryBtnStyle: React.CSSProperties = {
  height: 40,
  padding: '0 14px',
  borderRadius: 10,
  border: 'none',
  background: 'var(--accent)',
  color: '#FFFFFF',
  fontSize: 13,
  fontWeight: 700,
  cursor: 'pointer',
};

const secondaryBtnStyle: React.CSSProperties = {
  height: 32,
  padding: '0 10px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--bg-surface)',
  color: 'var(--text-primary)',
  fontSize: 11.5,
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
};
