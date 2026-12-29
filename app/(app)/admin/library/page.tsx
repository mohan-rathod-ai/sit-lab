'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderPlus,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  Star,
  Trash2,
} from 'lucide-react';
import { CompactHeader } from '@/components/ui/CompactHeader';
import { getAdminAuthClient } from '@/lib/supabase-auth-client';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  LIBRARY_CATEGORIES,
  getCategoryLabel,
  formatLibraryDate,
  type LibraryApprovedRoot,
  type LibraryConfigStatus,
  type LibraryFolder,
  type LibraryItem,
} from '@/lib/library-types';

interface AdminOverview {
  admin: { id: string; email: string; role: string };
  status: LibraryConfigStatus;
  roots: LibraryApprovedRoot[];
  folders: LibraryFolder[];
  mappings: Array<{
    folder_id: string;
    academic_year: string | null;
    department: string | null;
    semester: string | null;
    subject: string | null;
    module: string | null;
    category: string | null;
  }>;
  syncLogs: Array<{
    id: string;
    root_id: string;
    run_type: string;
    status: string;
    folders_scanned: number;
    files_scanned: number;
    added_count: number;
    renamed_count: number;
    moved_count: number;
    deleted_count: number;
    broken_count: number;
    error_message: string | null;
    started_at: string;
  }>;
  brokenItems: LibraryItem[];
  recentItems: LibraryItem[];
}

export default function AdminLibraryPage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [newRootId, setNewRootId] = useState('');
  const [newRootLabel, setNewRootLabel] = useState('');

  const [mapFolderId, setMapFolderId] = useState('');
  const [mapSemester, setMapSemester] = useState('');
  const [mapDepartment, setMapDepartment] = useState('');
  const [mapSubject, setMapSubject] = useState('');
  const [mapCategory, setMapCategory] = useState('');

  const loadOverview = useCallback(async (accessToken: string) => {
    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/library/overview', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || 'Access denied.');
        setOverview(null);
        return;
      }
      setOverview(json as AdminOverview);
    } catch {
      setAuthError('Could not load Academic Library admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const client = getAdminAuthClient();
    if (!client) return;
    void client.auth.getSession().then(({ data }) => {
      const t = data.session?.access_token ?? null;
      if (t) {
        setToken(t);
        void loadOverview(t);
      }
    });
  }, [loadOverview]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getAdminAuthClient();
    if (!client) {
      setAuthError('Supabase Auth is not configured on this deployment.');
      return;
    }
    setSigningIn(true);
    setAuthError(null);
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    setSigningIn(false);
    if (error || !data.session?.access_token) {
      setAuthError(error?.message || 'Sign-in failed.');
      return;
    }
    setToken(data.session.access_token);
    await loadOverview(data.session.access_token);
  };

  const handleSignOut = async () => {
    const client = getAdminAuthClient();
    await client?.auth.signOut();
    setToken(null);
    setOverview(null);
  };

  const callAction = async (busyKey: string, payload: Record<string, unknown>, successMsg: string) => {
    if (!token) return;
    setActionBusy(busyKey);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/library/actions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, msg: json.error || json.errorMessage || 'Action failed.' });
      } else {
        setFeedback({ ok: true, msg: successMsg });
        await loadOverview(token);
      }
    } catch {
      setFeedback({ ok: false, msg: 'Network error while running admin action.' });
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="screen" style={{ paddingBottom: 112 }}>
      <CompactHeader
        eyebrow="Team Gorkodi Admin"
        title="Library Console"
        subtitle="Google Drive sync, folder mappings & visibility"
        backHref="/library"
        action={
          token ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              style={{
                minHeight: 40,
                padding: '0 12px',
                borderRadius: 12,
                background: 'rgba(255,255,255,0.16)',
                border: '1px solid rgba(255,255,255,0.24)',
                color: '#FFFFFF',
                fontSize: 12.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          ) : undefined
        }
      />

      {!isSupabaseConfigured() && (
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 18,
            padding: 18,
            marginBottom: 14,
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
          }}
        >
          <AlertCircle size={18} color="#D97706" style={{ marginTop: 2, flexShrink: 0 }} />
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Supabase Auth is required for administrator access. Configure{' '}
            <code className="font-mono-num">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
            <code className="font-mono-num">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{' '}
            <code className="font-mono-num">SUPABASE_SERVICE_ROLE_KEY</code>, then apply{' '}
            <code className="font-mono-num">lib/supabase-migrations-buddy.sql</code> and{' '}
            <code className="font-mono-num">lib/supabase-migrations-library.sql</code>.
          </div>
        </div>
      )}

      {!overview && (
        <form
          onSubmit={handleSignIn}
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 18,
            padding: 18,
            maxWidth: 420,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={18} color="#1D5CE5" />
            <h2 className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>
              Administrator Sign In
            </h2>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', lineHeight: 1.45 }}>
            Protected by server-verified Supabase Auth roles (<code className="font-mono-num">public.user_roles</code>).
          </p>
          <input
            type="email"
            required
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Admin email"
          />
          <input
            type="password"
            required
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />
          {authError && (
            <div style={{ fontSize: 12.5, color: '#DC2626', fontWeight: 600 }}>{authError}</div>
          )}
          <button
            type="submit"
            disabled={signingIn || loading}
            className="settings-btn-primary"
          >
            {(signingIn || loading) && <Loader2 size={15} className="animate-spin" />}
            <span>Sign In to Library Console</span>
          </button>
          <Link href="/admin/buddy" prefetch={false} style={{ fontSize: 12.5, color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>
            Switch to Buddy AI Admin Console
          </Link>
        </form>
      )}

      {overview && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {feedback && (
            <div
              style={{
                padding: 12,
                borderRadius: 14,
                background: feedback.ok ? 'rgba(13, 163, 82, 0.12)' : 'rgba(239, 68, 68, 0.10)',
                color: feedback.ok ? '#0DA352' : '#DC2626',
                fontSize: 13,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {feedback.ok ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{feedback.msg}</span>
            </div>
          )}

          {/* Signed-in Status & Drive Config */}
          <section
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: 18,
              padding: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Shield size={18} color="#1D5CE5" />
              <div style={{ fontSize: 13 }}>
                <strong>{overview.admin.email}</strong> ({overview.admin.role}) ·{' '}
                Drive Key: {overview.status.driveKeyConfigured ? 'Configured' : 'Missing'}
              </div>
            </div>
            <button
              type="button"
              disabled={actionBusy === 'sync-default' || !overview.status.driveKeyConfigured}
              onClick={() =>
                void callAction(
                  'sync-default',
                  { action: 'trigger_sync' },
                  'Synchronization finished. Overview updated.'
                )
              }
              style={{
                minHeight: 40,
                padding: '0 14px',
                borderRadius: 12,
                border: 'none',
                background: 'var(--accent)',
                color: '#FFFFFF',
                fontSize: 13,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              {actionBusy === 'sync-default' ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              <span>Sync Drive Now</span>
            </button>
          </section>

          {/* Approved Drive Roots */}
          <section
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: 18,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>Approved Drive Roots</h2>
            {overview.roots.map((root) => (
              <div
                key={root.id}
                style={{
                  padding: '10px 0',
                  borderTop: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{root.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', fontVariantNumeric: 'tabular-nums' }}>
                    {root.id} · {root.folderCount} folders · {root.fileCount} files · {root.lastStatus}
                    {root.lastSyncedAt ? ` · ${formatLibraryDate(root.lastSyncedAt)}` : ''}
                  </div>
                  {root.lastError && (
                    <div style={{ fontSize: 12, color: '#DC2626', marginTop: 2 }}>{root.lastError}</div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    disabled={actionBusy === `sync-${root.id}`}
                    onClick={() => void callAction(`sync-${root.id}`, { action: 'trigger_sync', rootId: root.id }, `Synced ${root.label}.`)}
                    style={{
                      minHeight: 38,
                      padding: '0 12px',
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Sync
                  </button>
                  <button
                    type="button"
                    onClick={() => void callAction(`toggle-${root.id}`, { action: 'toggle_root', id: root.id, enabled: !root.enabled }, 'Root visibility updated.')}
                    style={{
                      minHeight: 38,
                      padding: '0 12px',
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: root.enabled ? 'rgba(13,163,82,0.12)' : 'var(--bg-elevated)',
                      color: root.enabled ? '#0DA352' : 'var(--text-secondary)',
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {root.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>
            ))}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
              <input
                className="input"
                placeholder="Drive folder ID"
                value={newRootId}
                onChange={(e) => setNewRootId(e.target.value)}
                style={{ flex: '1 1 180px' }}
              />
              <input
                className="input"
                placeholder="Label"
                value={newRootLabel}
                onChange={(e) => setNewRootLabel(e.target.value)}
                style={{ flex: '1 1 160px' }}
              />
              <button
                type="button"
                disabled={!newRootId.trim() || !newRootLabel.trim()}
                onClick={() => {
                  void callAction(
                    'add-root',
                    { action: 'add_root', id: newRootId.trim(), label: newRootLabel.trim() },
                    'Approved root added.'
                  );
                  setNewRootId('');
                  setNewRootLabel('');
                }}
                style={{
                  minHeight: 42,
                  padding: '0 14px',
                  borderRadius: 12,
                  border: 'none',
                  background: '#FACC15',
                  color: '#1E293B',
                  fontSize: 13,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <FolderPlus size={15} />
                <span>Add Root</span>
              </button>
            </div>
          </section>

          {/* Folder Classification Mapping */}
          <section
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: 18,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>Folder Classification Mappings</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
              <select className="input" value={mapFolderId} onChange={(e) => setMapFolderId(e.target.value)}>
                <option value="">Select folder…</option>
                {overview.folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.pathNames.length ? f.pathNames.join(' / ') : f.name}
                  </option>
                ))}
              </select>
              <input className="input" placeholder="Department (e.g. CSE)" value={mapDepartment} onChange={(e) => setMapDepartment(e.target.value)} />
              <input className="input" placeholder="Semester (e.g. Sem 5)" value={mapSemester} onChange={(e) => setMapSemester(e.target.value)} />
              <input className="input" placeholder="Subject" value={mapSubject} onChange={(e) => setMapSubject(e.target.value)} />
              <select className="input" value={mapCategory} onChange={(e) => setMapCategory(e.target.value)}>
                <option value="">Auto category</option>
                {LIBRARY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={!mapFolderId}
              onClick={() =>
                void callAction(
                  'save-map',
                  {
                    action: 'save_folder_mapping',
                    folderId: mapFolderId,
                    department: mapDepartment || null,
                    semester: mapSemester || null,
                    subject: mapSubject || null,
                    category: mapCategory || null,
                  },
                  'Folder mapping saved. Trigger Sync to apply to nested files.'
                )
              }
              style={{
                alignSelf: 'flex-start',
                minHeight: 40,
                padding: '0 14px',
                borderRadius: 12,
                border: 'none',
                background: 'var(--accent)',
                color: '#FFFFFF',
                fontSize: 13,
                fontWeight: 600,
                cursor: mapFolderId ? 'pointer' : 'not-allowed',
              }}
            >
              Save Mapping
            </button>

            {overview.mappings.map((m) => (
              <div
                key={m.folder_id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border)',
                  fontSize: 12.5,
                }}
              >
                <span style={{ color: 'var(--text-secondary)' }}>
                  <code className="font-mono-num">{m.folder_id}</code> · {[m.department, m.semester, m.subject, m.category ? getCategoryLabel(m.category) : null].filter(Boolean).join(' · ')}
                </span>
                <button
                  type="button"
                  onClick={() => void callAction(`del-map-${m.folder_id}`, { action: 'delete_folder_mapping', folderId: m.folder_id }, 'Mapping deleted.')}
                  aria-label="Delete mapping"
                  style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer', padding: 6 }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </section>

          {/* Resource Moderation & Featured */}
          <section
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: 18,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>
              Recent Resources · {overview.recentItems.length}
            </h2>
            {overview.recentItems.slice(0, 20).map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border)',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                    {getCategoryLabel(item.category)}{item.subject ? ` · ${item.subject}` : ''}{item.isBrokenLink ? ' · Broken link' : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    aria-label={item.isFeatured ? 'Unfeature' : 'Feature'}
                    onClick={() => void callAction(`feat-${item.id}`, { action: 'update_item', id: item.id, isFeatured: !item.isFeatured }, 'Updated featured state.')}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: item.isFeatured ? 'rgba(250,204,21,0.2)' : 'var(--bg-elevated)',
                      color: item.isFeatured ? '#B45309' : 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Star size={15} fill={item.isFeatured ? '#FACC15' : 'none'} />
                  </button>
                  <button
                    type="button"
                    aria-label={item.isHidden ? 'Unhide' : 'Hide'}
                    onClick={() => void callAction(`hide-${item.id}`, { action: 'update_item', id: item.id, isHidden: !item.isHidden }, 'Updated visibility.')}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: item.isHidden ? 'rgba(239,68,68,0.12)' : 'var(--bg-elevated)',
                      color: item.isHidden ? '#DC2626' : 'var(--text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    {item.isHidden ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            ))}
          </section>

          {/* Sync History & Broken Links */}
          <section
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: 18,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>Synchronization Logs</h2>
            {overview.syncLogs.length === 0 && (
              <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)' }}>No synchronization runs recorded yet.</p>
            )}
            {overview.syncLogs.slice(0, 10).map((log) => (
              <div
                key={log.id}
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  paddingTop: 8,
                  borderTop: '1px solid var(--border)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <strong>{log.status}</strong> ({log.run_type}) · {formatLibraryDate(log.started_at)} ·{' '}
                {log.files_scanned} files · +{log.added_count} added · {log.renamed_count} renamed · {log.deleted_count} removed
                {log.broken_count > 0 ? ` · ${log.broken_count} broken` : ''}
                {log.error_message && <div style={{ color: '#DC2626', marginTop: 2 }}>{log.error_message}</div>}
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
