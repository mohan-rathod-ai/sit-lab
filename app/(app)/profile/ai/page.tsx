'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2, Eye, EyeOff, Trash2 } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { checkServerAIStatus } from '@/lib/ai-client';
import { SettingSubpageShell } from '@/components/ui/SettingSubpageShell';

const MODELS = [
  { id: 'openai/gpt-4o', label: 'GPT-4o (Recommended)' },
  { id: 'meta-llama/llama-3.2-3b-instruct:free', label: 'Llama 3.2 3B (Free)' },
  { id: 'meta-llama/llama-3.1-8b-instruct:free', label: 'Llama 3.1 8B (Free)' },
  { id: 'google/gemma-3-4b-it:free', label: 'Gemma 3 4B (Free)' },
  { id: 'google/gemma-2-9b-it:free', label: 'Gemma 2 9B (Free)' },
  { id: 'mistralai/mistral-7b-instruct:free', label: 'Mistral 7B (Free)' },
  { id: 'mistralai/mistral-small-3.2-24b-instruct:free', label: 'Mistral Small 3.2 24B (Free)' },
  { id: 'qwen/qwen-2.5-7b-instruct:free', label: 'Qwen 2.5 7B (Free)' },
  { id: 'qwen/qwen3-8b:free', label: 'Qwen 3 8B (Free)' },
  { id: 'deepseek/deepseek-chat-v3-0324:free', label: 'DeepSeek V3 (Free)' },
];

export default function AISettingsPage() {
  const { data, updateSettings } = useApp();
  const s = data.settings;
  const [serverKeyConfigured, setServerKeyConfigured] = useState<boolean | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    checkServerAIStatus().then(setServerKeyConfigured);
  }, []);

  const patch = (updates: Partial<typeof s>) => {
    updateSettings(updates);
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: s.aiProvider || 'openrouter',
          apiKey: s.aiApiKey || '',
          model: s.aiModel,
          endpoint: s.aiEndpoint,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setTestResult({ ok: true, msg: json.message || 'Connection verified.' });
      } else {
        setTestResult({ ok: false, msg: json.error || 'Connection failed.' });
      }
    } catch {
      setTestResult({ ok: false, msg: 'Could not reach the server test endpoint.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <SettingSubpageShell
      title="AI Assistant"
      subtitle="Server status, model, and placement"
      saved={saved}
    >
      <div
        className="settings-card-padded"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 12,
        }}
      >
        {serverKeyConfigured === null ? (
          <Loader2 size={18} className="animate-spin" color="var(--text-tertiary)" style={{ marginTop: 2, flexShrink: 0 }} />
        ) : serverKeyConfigured ? (
          <CheckCircle2 size={18} color="#10B981" style={{ marginTop: 2, flexShrink: 0 }} />
        ) : (
          <AlertCircle size={18} color="#F59E0B" style={{ marginTop: 2, flexShrink: 0 }} />
        )}
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
          {serverKeyConfigured === null
            ? 'Checking server AI configuration…'
            : serverKeyConfigured
            ? 'Server OPENROUTER_API_KEY is active. You do not need to enter a personal key.'
            : 'No server OPENROUTER_API_KEY configured. You can add an optional personal OpenRouter key below.'}
        </div>
      </div>

      <section className="profile-section" aria-label="Model and key settings">
        <h2 className="profile-section-label">Configuration</h2>
        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label htmlFor="ai-key" className="form-label">Optional Personal OpenRouter Key</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="ai-key"
                className="input font-mono-num"
                type={showKey ? 'text' : 'password'}
                value={s.aiApiKey || ''}
                onChange={(e) => patch({ aiApiKey: e.target.value.trim() })}
                placeholder="sk-or-v1-..."
                autoComplete="off"
                style={{ flex: 1, minWidth: 0 }}
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Hide key' : 'Show key'}
                className="icon-btn-touch"
              >
                {showKey ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
              {s.aiApiKey && (
                <button
                  type="button"
                  onClick={() => patch({ aiApiKey: '' })}
                  aria-label="Clear personal key"
                  className="icon-btn-touch"
                >
                  <Trash2 size={17} color="#DC2626" />
                </button>
              )}
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 6, lineHeight: 1.4 }}>
              Requests route through this app&apos;s backend. The server environment key is preferred when configured.
            </p>
          </div>

          <div>
            <label htmlFor="ai-model-select" className="form-label">Model</label>
            <select
              id="ai-model-select"
              className="input"
              value={MODELS.some((m) => m.id === s.aiModel) ? s.aiModel : 'custom'}
              onChange={(e) => {
                if (e.target.value !== 'custom') patch({ aiModel: e.target.value });
              }}
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
              <option value="custom">Custom model ID</option>
            </select>
            <input
              className="input font-mono-num"
              style={{ marginTop: 8, fontSize: 12.5 }}
              value={s.aiModel || ''}
              onChange={(e) => patch({ aiModel: e.target.value })}
              placeholder="openai/gpt-4o"
              aria-label="Custom model ID"
            />
          </div>

          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="settings-btn-primary"
          >
            {testing && <Loader2 size={16} className="animate-spin" />}
            <span>{testing ? 'Testing Connection…' : 'Test AI Connection'}</span>
          </button>

          {testResult && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: testResult.ok ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                color: testResult.ok ? '#059669' : '#DC2626',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              {testResult.msg}
            </div>
          )}
        </div>
      </section>

      <section className="profile-section" aria-label="Floating mascot placement">
        <h2 className="profile-section-label">Floating Mascot Placement</h2>
        <div className="settings-card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            {(
              [
                { id: 'left', label: 'Left' },
                { id: 'right', label: 'Right' },
                { id: 'minimized', label: 'Minimized' },
              ] as const
            ).map((opt) => {
              const active = (s.aiBotPosition || 'right') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => patch({ aiBotPosition: opt.id })}
                  aria-pressed={active}
                  style={{
                    minHeight: 44,
                    borderRadius: 12,
                    border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                    background: active ? 'var(--accent-light)' : 'var(--bg-base)',
                    color: active ? 'var(--accent)' : 'var(--text-primary)',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
            The floating mascot hides automatically on Profile pages, inside dialogs, and while editing text fields.
          </p>
        </div>
      </section>
    </SettingSubpageShell>
  );
}
