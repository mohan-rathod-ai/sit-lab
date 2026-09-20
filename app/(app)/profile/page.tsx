'use client';
import { useState, useRef, useCallback } from 'react';
import {
  User, School, Bell, Palette, Bot, Database,
  Sun, Moon, Monitor, Zap, Check, Eye, EyeOff,
  AlarmClock, BedDouble, Upload, X,
  RefreshCw, Save, ChevronDown, ChevronUp, Loader2
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { UserSettings } from '@/lib/store';
import { SUBJECTS } from '@/lib/timetable-data';
import { EditableSubjectRow } from '@/components/profile/EditableSubjectRow';
import { BookOpen } from 'lucide-react';

const ACCENT_COLORS = [
  { hex: '#7C3AED', label: 'Purple' },
  { hex: '#2563EB', label: 'Blue'   },
  { hex: '#059669', label: 'Green'  },
  { hex: '#EA580C', label: 'Orange' },
  { hex: '#DB2777', label: 'Pink'   },
  { hex: '#0EA5E9', label: 'Sky'    },
];

const THEMES = [
  { id: 'light',  label: 'Light',  Icon: Sun    },
  { id: 'dark',   label: 'Dark',   Icon: Moon   },
  { id: 'amoled', label: 'AMOLED', Icon: Zap    },
  { id: 'system', label: 'System', Icon: Monitor},
];

const AI_MODELS = [
  { value: 'meta-llama/llama-3.2-3b-instruct:free',               label: '🆓 Llama 3.2 3B — Fast & Free'         },
  { value: 'meta-llama/llama-3.1-8b-instruct:free',               label: '🆓 Llama 3.1 8B — Smart & Free'        },
  { value: 'meta-llama/llama-3.3-70b-instruct:free',              label: '🆓 Llama 3.3 70B — Best Free'          },
  { value: 'google/gemma-2-9b-it:free',                           label: '🆓 Google Gemma 2 9B — Free'           },
  { value: 'google/gemma-3-27b-it:free',                          label: '🆓 Google Gemma 3 27B — Free Large'    },
  { value: 'deepseek/deepseek-r1-0528:free',                      label: '🆓 DeepSeek R1 — Reasoning Free'       },
  { value: 'deepseek/deepseek-chat-v3-0324:free',                 label: '🆓 DeepSeek V3 Chat — Free'            },
  { value: 'qwen/qwen3-8b:free',                                  label: '🆓 Qwen 3 8B — Free'                   },
  { value: 'qwen/qwen3-30b-a3b:free',                             label: '🆓 Qwen 3 30B MoE — Free'             },
  { value: 'mistralai/mistral-small-3.2-24b-instruct:free',       label: '🆓 Mistral Small 24B — Free'           },
  { value: 'microsoft/phi-4:free',                                label: '🆓 Phi-4 — Free'                       },
  { value: 'openai/gpt-4o',                                       label: '💎 GPT-4o — OpenAI'                    },
  { value: 'openai/gpt-4o-mini',                                  label: '💎 GPT-4o Mini — OpenAI'               },
  { value: 'anthropic/claude-opus-4',                             label: '💎 Claude Opus 4 — Best'               },
  { value: 'anthropic/claude-sonnet-4-5',                         label: '💎 Claude Sonnet 4.5'                  },
  { value: 'anthropic/claude-haiku-3-5',                          label: '💎 Claude Haiku 3.5 — Fast'            },
  { value: 'google/gemini-2.5-pro',                               label: '💎 Gemini 2.5 Pro — Google'            },
  { value: 'google/gemini-2.5-flash',                             label: '💎 Gemini 2.5 Flash — Google'          },
  { value: 'deepseek/deepseek-r1',                                label: '💎 DeepSeek R1 — Full Reasoning'       },
  { value: 'meta-llama/llama-3.1-405b-instruct',                  label: '💎 Llama 3.1 405B — Largest'          },
  { value: 'custom',                                              label: '⚙️ Custom model ID...'                  },
];

type Section = 'identity' | 'college' | 'appearance' | 'ai' | 'alarm' | 'sleep' | 'notifications' | 'data';

// ── My Subjects Section (standalone, uses context directly) ────────────────────
function SubjectsSection() {
  const [collapsed, setCollapsed] = useState(false);
  const subjectList = Object.values(SUBJECTS);

  return (
    <div style={{ marginBottom: 16 }}>
      <button
        onClick={() => setCollapsed(!collapsed)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px', background: 'var(--bg-surface)',
          border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)',
          cursor: 'pointer', color: 'var(--text-primary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 10,
            background: 'rgba(var(--accent-rgb),0.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <BookOpen size={15} color="var(--accent)" />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>My Subjects</div>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
              Edit display names, faculty &amp; rooms (device-only)
            </div>
          </div>
        </div>
        <span style={{ fontSize: 18, color: 'var(--text-tertiary)' }}>{collapsed ? '▸' : '▾'}</span>
      </button>

      {!collapsed && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {subjectList.map(subject => (
            <EditableSubjectRow key={subject.id} subject={subject} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const { data, isLoaded, updateSettings } = useApp();

  // Collapsed sections
  const [collapsed, setCollapsed] = useState<Set<Section>>(new Set());
  const toggleSection = (s: Section) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  const isCollapsed = (s: Section) => collapsed.has(s);

  // Pending changes (batched until Save)
  const [pending, setPending] = useState<Partial<UserSettings>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const patch = useCallback((p: Partial<UserSettings>) => {
    setPending((prev) => ({ ...prev, ...p }));
    setIsDirty(true);
  }, []);

  const handleSave = async () => {
    if (!isDirty) return;
    setIsSaving(true);
    await new Promise((r) => setTimeout(r, 400)); // smooth delay
    updateSettings(pending);
    setPending({});
    setIsDirty(false);
    setIsSaving(false);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  // Merged view: committed + pending
  const s = isLoaded ? { ...data.settings, sounds: data.settings.sounds ?? {}, ...pending } : null;

  const [showKey, setShowKey] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const isPreset = (m: string) => AI_MODELS.some((x) => x.value === m && x.value !== 'custom');
  const [customModel, setCustomModel] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      const stored = JSON.parse(localStorage.getItem('classflow-data') || '{}');
      const m = stored?.settings?.aiModel || '';
      return isPreset(m) ? '' : m;
    } catch { return ''; }
  });
  const alarmFileRef = useRef<HTMLInputElement>(null);
  const notifFileRef = useRef<HTMLInputElement>(null);

  const effectiveModel =
    (s?.aiModel === 'custom' || (s?.aiModel && !isPreset(s.aiModel)))
      ? customModel
      : s?.aiModel || 'meta-llama/llama-3.2-3b-instruct:free';

  if (!isLoaded || !s) {
    return (
      <div style={{ padding: 24 }}>
        {[200, 120, 80, 80, 80].map((h, i) => (
          <div key={i} className="skeleton" style={{ height: h, borderRadius: 16, marginBottom: 16 }} />
        ))}
      </div>
    );
  }

  const testConnection = async () => {
    if (!s.aiApiKey) { setTestResult('❌ No API key — paste your OpenRouter key above'); return; }
    const modelToTest = effectiveModel;
    if (!modelToTest || modelToTest === 'custom') {
      setTestResult('❌ Enter a model ID in the custom model field'); return;
    }
    setTestResult(`⏳ Testing ${modelToTest.split('/').pop()}...`);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: s.aiApiKey,
          model: modelToTest,
          messages: [{ role: 'user', content: 'Say "Connection successful!" in 5 words.' }],
        }),
      });
      const d = await res.json();
      if (res.ok && d.content) {
        const note = d.note ? `\n${d.note}` : '';
        setTestResult(`✅ ${d.content?.slice(0, 80) || 'Connected!'}${note}`);
      } else {
        setTestResult(`❌ ${d.error || `HTTP ${res.status}`}`);
      }
    } catch {
      setTestResult('❌ Network error — is internet available?');
    }
    setTimeout(() => setTestResult(null), 12000);
  };

  const handleSoundUpload = (type: 'alarm' | 'notif', file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      if (type === 'alarm') {
        patch({ sounds: { ...s.sounds, alarmSoundBase64: base64, alarmSoundName: file.name, alarmSoundType: file.type } });
      } else {
        patch({ sounds: { ...s.sounds, notifSoundBase64: base64, notifSoundName: file.name, notifSoundType: file.type } });
      }
    };
    reader.readAsDataURL(file);
  };

  const playSound = (base64: string | undefined) => {
    if (!base64) return;
    const audio = new Audio(base64);
    audio.play().catch(() => {});
    setTimeout(() => audio.pause(), 3000);
  };

  const removeSound = (type: 'alarm' | 'notif') => {
    if (type === 'alarm') {
      patch({ sounds: { ...s.sounds, alarmSoundBase64: undefined, alarmSoundName: undefined } });
    } else {
      patch({ sounds: { ...s.sounds, notifSoundBase64: undefined, notifSoundName: undefined } });
    }
  };

  return (
    <div className="screen" style={{ paddingBottom: isDirty ? 'calc(var(--nav-height) + 80px)' : undefined }}>

      {/* ── Hero Card ── */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <div style={{
          background: 'linear-gradient(135deg, var(--accent) 0%, #A855F7 60%, #EC4899 100%)',
          borderRadius: 'var(--radius-xl)',
          padding: '28px 24px',
          color: 'white',
          position: 'relative',
          overflow: 'hidden',
        }}>
          {/* Decorative circles */}
          <div style={{ position: 'absolute', top: -30, right: -30, width: 140, height: 140, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
          <div style={{ position: 'absolute', bottom: -20, left: -20, width: 100, height: 100, borderRadius: '50%', background: 'rgba(255,255,255,0.04)' }} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 18, position: 'relative' }}>
            {/* Avatar */}
            <div style={{
              width: 68, height: 68, borderRadius: '50%',
              background: 'rgba(255,255,255,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 28, fontWeight: 900, flexShrink: 0,
              border: '2.5px solid rgba(255,255,255,0.35)',
              boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
              backdropFilter: 'blur(8px)',
            }}>
              {(s.name || 'S').charAt(0).toUpperCase()}
            </div>

            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, opacity: 0.7, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>
                Student Profile
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.01em' }}>
                {s.name || 'Your Name'}
              </div>
              <div style={{ fontSize: 12, opacity: 0.8, marginTop: 3, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 6, padding: '2px 8px' }}>
                  {s.usn || '1SI24CI035'}
                </span>
                <span style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 6, padding: '2px 8px' }}>
                  {s.year || '3rd Year'}
                </span>
                <span style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 6, padding: '2px 8px' }}>
                  {s.department?.split(' ')[0] || 'CSE'}
                </span>
              </div>
            </div>
          </div>

          {/* Dirty indicator */}
          {isDirty && (
            <div style={{ marginTop: 14, padding: '8px 12px', background: 'rgba(255,255,255,0.15)', borderRadius: 10, fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#FCD34D', animation: 'pulse-glow 1.5s ease-in-out infinite' }} />
              Unsaved changes — tap Save below
            </div>
          )}
        </div>
      </div>

      {/* ── Personal Info ── */}
      <SettingSection
        icon={<User size={16} />}
        title="Personal Info"
        section="identity"
        collapsed={isCollapsed('identity')}
        onToggle={() => toggleSection('identity')}
      >
        <FieldRow label="Full Name">
          <input className="input" value={s.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Full name" id="setting-name" />
        </FieldRow>
        <FieldRow label="USN / Roll Number">
          <input className="input" value={s.usn} onChange={(e) => patch({ usn: e.target.value })} placeholder="1SI24CI035" id="setting-usn"
            style={{ fontFamily: 'monospace', letterSpacing: '0.06em', fontWeight: 700 }} />
        </FieldRow>
        <FieldRow label="Date of Birth">
          <input className="input" type="date" value={s.dob} onChange={(e) => patch({ dob: e.target.value })} id="setting-dob" />
        </FieldRow>
        <FieldRow label="Year of Study">
          <select className="input" value={s.year} onChange={(e) => patch({ year: e.target.value })} id="setting-year">
            <option>1st Year</option>
            <option>2nd Year</option>
            <option>3rd Year</option>
            <option>4th Year</option>
          </select>
        </FieldRow>
      </SettingSection>

      {/* ── College ── */}
      <SettingSection icon={<School size={16} />} title="College & Academic" section="college" collapsed={isCollapsed('college')} onToggle={() => toggleSection('college')}>
        <FieldRow label="College Name">
          <input className="input" value={s.college} onChange={(e) => patch({ college: e.target.value })} placeholder="College name" id="setting-college" />
        </FieldRow>
        <FieldRow label="Department">
          <input className="input" value={s.department} onChange={(e) => patch({ department: e.target.value })} placeholder="e.g. Computer Science Engineering" id="setting-dept" />
        </FieldRow>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <FieldRow label="Semester">
            <input className="input" value={s.semester} onChange={(e) => patch({ semester: e.target.value })} placeholder="e.g. V Sem" id="setting-sem" />
          </FieldRow>
          <FieldRow label="Section">
            <input className="input" value={s.section} onChange={(e) => patch({ section: e.target.value })} placeholder="A / B / C" id="setting-section" />
          </FieldRow>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <FieldRow label="Lab Group">
            <select className="input" value={s.group} onChange={(e) => patch({ group: e.target.value as 'M1' | 'M2' })} id="setting-group">
              <option value="M1">M1</option>
              <option value="M2">M2</option>
            </select>
          </FieldRow>
          <FieldRow label="Attendance Target">
            <select className="input" value={s.targetAttendance} onChange={(e) => patch({ targetAttendance: parseInt(e.target.value) })} id="setting-attendance-target">
              {[75, 80, 85, 90].map((v) => <option key={v} value={v}>{v}%</option>)}
            </select>
          </FieldRow>
        </div>
      </SettingSection>

      {/* ── My Subjects (editable) ── */}
      <SubjectsSection />

      {/* ── Appearance ── */}
      <SettingSection icon={<Palette size={16} />} title="Appearance" section="appearance" collapsed={isCollapsed('appearance')} onToggle={() => toggleSection('appearance')}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 10, letterSpacing: '0.04em' }}>THEME</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {THEMES.map(({ id, label, Icon }) => (
              <button key={id} onClick={() => patch({ theme: id as UserSettings['theme'] })} id={`theme-${id}`}
                style={{
                  padding: '12px 14px', borderRadius: 'var(--radius-md)',
                  border: `2px solid ${s.theme === id ? 'var(--accent)' : 'var(--border)'}`,
                  background: s.theme === id ? 'rgba(var(--accent-rgb), 0.1)' : 'var(--bg-base)',
                  display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
                  color: s.theme === id ? 'var(--accent)' : 'var(--text-secondary)',
                  fontSize: 13, fontWeight: 700, transition: 'all 0.2s ease',
                }}>
                <Icon size={15} /> {label}
                {s.theme === id && <Check size={13} style={{ marginLeft: 'auto' }} />}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 10, letterSpacing: '0.04em' }}>ACCENT COLOR</div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            {ACCENT_COLORS.map(({ hex, label }) => (
              <button key={hex} onClick={() => patch({ accentColor: hex })} aria-label={`${label} accent`} id={`accent-${label.toLowerCase()}`}
                style={{
                  width: 40, height: 40, borderRadius: '50%', background: hex,
                  border: `3px solid ${s.accentColor === hex ? 'var(--text-primary)' : 'transparent'}`,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)',
                  transform: s.accentColor === hex ? 'scale(1.2)' : 'scale(1)',
                  boxShadow: s.accentColor === hex ? `0 4px 16px ${hex}80` : 'none',
                }}>
                {s.accentColor === hex && <Check size={14} color="white" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </div>

        <ToggleRow label="Smooth Animations" description="Page transitions and micro-interactions" checked={s.animationsEnabled} onChange={(v) => patch({ animationsEnabled: v })} id="toggle-animations" />
      </SettingSection>

      {/* ── AI Assistant ── */}
      <SettingSection icon={<Bot size={16} />} title="AI Assistant" section="ai" collapsed={isCollapsed('ai')} onToggle={() => toggleSection('ai')}>
        <div style={{
          padding: '12px 16px',
          background: 'linear-gradient(135deg, rgba(var(--accent-rgb),0.08), rgba(168,85,247,0.08))',
          border: '1px solid rgba(var(--accent-rgb),0.2)',
          borderRadius: 12, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6,
        }}>
          🆓 Get a <strong>free API key</strong> at{' '}
          <a href="https://openrouter.ai" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontWeight: 700 }}>openrouter.ai</a>
          {' '}— supports Llama, Gemma, Mistral for free!
        </div>

        <FieldRow label="OpenRouter API Key">
          <div style={{ position: 'relative' }}>
            <input className="input" type={showKey ? 'text' : 'password'} value={s.aiApiKey}
              onChange={(e) => patch({ aiApiKey: e.target.value })} placeholder="sk-or-v1-..." id="ai-api-key"
              style={{ paddingRight: 44 }} />
            <button onClick={() => setShowKey(!showKey)}
              style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}>
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </FieldRow>

        <FieldRow label="AI Model">
          <select className="input"
            value={isPreset(s.aiModel) ? s.aiModel : 'custom'}
            onChange={(e) => {
              if (e.target.value === 'custom') {
                patch({ aiModel: 'custom' });
              } else {
                patch({ aiModel: e.target.value });
                setCustomModel('');
              }
            }}
            id="ai-model-select">
            {AI_MODELS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </FieldRow>

        {!isPreset(s.aiModel) && (
          <FieldRow label="Custom Model ID">
            <input className="input" type="text" value={customModel}
              onChange={(e) => {
                setCustomModel(e.target.value);
                if (e.target.value.trim()) patch({ aiModel: e.target.value.trim() });
              }}
              placeholder="e.g. anthropic/claude-3-haiku" id="ai-custom-model" spellCheck={false} />
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
              Any <a href="https://openrouter.ai/models" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>OpenRouter model ID</a>. Append <code style={{ background: 'var(--bg-base)', padding: '1px 4px', borderRadius: 4 }}>:free</code> for free models.
            </div>
          </FieldRow>
        )}

        <div style={{ fontSize: 12, color: 'var(--text-tertiary)', textAlign: 'center' }}>
          Active: <strong style={{ color: 'var(--accent)' }}>{effectiveModel || '— select a model —'}</strong>
        </div>

        <button className="btn-ghost" onClick={testConnection} id="test-ai-connection" style={{ width: '100%', justifyContent: 'center' }}>
          <RefreshCw size={15} /> Test Connection
        </button>
        {testResult && (
          <div style={{
            textAlign: 'center', fontSize: 12, whiteSpace: 'pre-line', padding: '10px 14px',
            background: 'var(--bg-base)', borderRadius: 10, border: '1px solid var(--border)',
            color: testResult.startsWith('✅') ? '#22C55E' : testResult.startsWith('❌') ? '#EF4444' : 'var(--text-secondary)',
          }}>
            {testResult}
          </div>
        )}
      </SettingSection>

      {/* ── Alarm ── */}
      <SettingSection icon={<AlarmClock size={16} />} title="Morning Alarm" section="alarm" collapsed={isCollapsed('alarm')} onToggle={() => toggleSection('alarm')}>
        <ToggleRow label="Enable Alarm" description="Requires completing morning tasks to dismiss"
          checked={s.alarmEnabled} onChange={(v) => patch({ alarmEnabled: v })} id="toggle-alarm" />
        {s.alarmEnabled && (
          <FieldRow label="Alarm Time">
            <input className="input" type="time" value={s.alarmTime} onChange={(e) => patch({ alarmTime: e.target.value })} id="setting-alarm-time" />
          </FieldRow>
        )}
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '0.04em', marginBottom: 8 }}>ALARM SOUND</div>
          {s?.sounds?.alarmSoundBase64 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 10 }}>
              <span style={{ fontSize: 18 }}>🎵</span>
              <span style={{ flex: 1, fontSize: 13, color: 'var(--text-primary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s?.sounds?.alarmSoundName || 'Custom sound'}</span>
              <button onClick={() => playSound(s?.sounds?.alarmSoundBase64)} style={{ background: 'var(--accent)', border: 'none', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', color: 'white', fontSize: 11, fontWeight: 600 }}>▶ Test</button>
              <button onClick={() => removeSound('alarm')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}><X size={14} /></button>
            </div>
          ) : (
            <button className="btn-ghost" onClick={() => alarmFileRef.current?.click()} style={{ width: '100%', justifyContent: 'center' }} id="upload-alarm-sound">
              <Upload size={16} /> Upload Alarm Sound (MP3/WAV)
            </button>
          )}
          <input ref={alarmFileRef} type="file" accept="audio/*" style={{ display: 'none' }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleSoundUpload('alarm', f); }} />
        </div>
      </SettingSection>

      {/* ── Sleep Mode ── */}
      <SettingSection icon={<BedDouble size={16} />} title="Sleep Mode" section="sleep" collapsed={isCollapsed('sleep')} onToggle={() => toggleSection('sleep')}>
        <ToggleRow label="Enable Sleep Mode" description="Locks the app during sleep hours with a full-screen overlay"
          checked={s.sleepModeEnabled} onChange={(v) => patch({ sleepModeEnabled: v })} id="toggle-sleep" />
        {s.sleepModeEnabled && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <FieldRow label="Sleep Time">
              <input className="input" type="time" value={s.sleepTime} onChange={(e) => patch({ sleepTime: e.target.value })} id="setting-sleep-time" />
            </FieldRow>
            <FieldRow label="Wake Time">
              <input className="input" type="time" value={s.wakeTime} onChange={(e) => patch({ wakeTime: e.target.value })} id="setting-wake-time" />
            </FieldRow>
          </div>
        )}
      </SettingSection>

      {/* ── Notifications ── */}
      <SettingSection icon={<Bell size={16} />} title="Notifications" section="notifications" collapsed={isCollapsed('notifications')} onToggle={() => toggleSection('notifications')}>
        <ToggleRow label="Enable Notifications" description="Class reminders and task alerts"
          checked={s.notificationsEnabled} onChange={(v) => patch({ notificationsEnabled: v })} id="toggle-notifications" />
        <FieldRow label="Default Reminder">
          <select className="input" value={s.defaultReminderMinutes} onChange={(e) => patch({ defaultReminderMinutes: parseInt(e.target.value) })} id="setting-reminder">
            {[5, 10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes before</option>)}
          </select>
        </FieldRow>
        <FieldRow label="Class Reminder (push notification)">
          <select className="input"
            value={s.classReminderMinutes ?? 15}
            onChange={(e) => patch({ classReminderMinutes: parseInt(e.target.value) })}
            id="setting-class-reminder">
            {[5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} min before class</option>)}
          </select>
        </FieldRow>
        <div style={{
          padding: '10px 14px', borderRadius: 10, fontSize: 12, lineHeight: 1.6,
          background: typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
            ? '#10B98112' : '#F59E0B10',
          border: `1px solid ${typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
            ? '#10B98130' : '#F59E0B30'}`,
          color: 'var(--text-secondary)',
        }}>
          {typeof window !== 'undefined' && 'Notification' in window
            ? Notification.permission === 'granted'
              ? '✅ Push notifications are enabled. You\'ll get reminders before each class.'
              : Notification.permission === 'denied'
                ? '❌ Notifications blocked. Enable them in your browser/OS settings.'
                : '🔔 Go to the Home page to enable class reminders.'
            : '⚠️ Your browser does not support push notifications.'}
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '0.04em', marginBottom: 8 }}>NOTIFICATION SOUND</div>
          {s?.sounds?.notifSoundBase64 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 10 }}>
              <span style={{ fontSize: 18 }}>🔔</span>
              <span style={{ flex: 1, fontSize: 13, color: 'var(--text-primary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s?.sounds?.notifSoundName || 'Custom notification'}</span>
              <button onClick={() => playSound(s?.sounds?.notifSoundBase64)} style={{ background: 'var(--accent)', border: 'none', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', color: 'white', fontSize: 11, fontWeight: 600 }}>▶ Test</button>
              <button onClick={() => removeSound('notif')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}><X size={14} /></button>
            </div>
          ) : (
            <button className="btn-ghost" onClick={() => notifFileRef.current?.click()} style={{ width: '100%', justifyContent: 'center' }} id="upload-notif-sound">
              <Upload size={16} /> Upload Notification Sound
            </button>
          )}
          <input ref={notifFileRef} type="file" accept="audio/*" style={{ display: 'none' }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleSoundUpload('notif', f); }} />
        </div>
      </SettingSection>

      {/* ── Data & Backup ── */}
      <SettingSection icon={<Database size={16} />} title="Data & Backup" section="data" collapsed={isCollapsed('data')} onToggle={() => toggleSection('data')}>
        <button className="btn-ghost" id="export-data-btn" style={{ width: '100%', justifyContent: 'center' }}
          onClick={() => {
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = 'classflow-backup.json'; a.click();
          }}>
          Export Data (JSON)
        </button>
        <button className="btn-ghost" id="reset-data-btn" style={{ width: '100%', justifyContent: 'center', color: '#EF4444', borderColor: '#EF444440' }}
          onClick={() => { if (confirm('Reset all data? This cannot be undone.')) { localStorage.clear(); window.location.reload(); } }}>
          Reset All Data
        </button>
      </SettingSection>

      <div style={{ marginTop: 12, marginBottom: 40, textAlign: 'center', fontSize: 11, color: 'var(--text-tertiary)', lineHeight: 1.8 }}>
        ClassFlow AI · {s.semester}, Section {s.section}<br />
        SIT Tumakuru · <span style={{ opacity: 0.5 }}>v2.0 — Built for Mohan Rathod 🚀</span>
      </div>

      {/* ── Sticky Save Button ── */}
      {isDirty && (
        <div style={{
          position: 'fixed',
          bottom: 'calc(var(--nav-height) + 12px)',
          left: 16,
          right: 76, // leave space for AI bot
          zIndex: 40,
          animation: 'slideUp 0.35s cubic-bezier(0.22,1,0.36,1)',
        }}>
          <button
            onClick={handleSave}
            disabled={isSaving}
            id="save-profile-btn"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              padding: '14px 24px',
              borderRadius: 'var(--radius-pill)',
              background: saveSuccess
                ? 'linear-gradient(135deg, #10B981, #059669)'
                : 'linear-gradient(135deg, var(--accent), #A855F7)',
              border: 'none',
              cursor: isSaving ? 'wait' : 'pointer',
              color: 'white',
              fontSize: 15,
              fontWeight: 800,
              boxShadow: '0 8px 32px rgba(var(--accent-rgb), 0.5)',
              transition: 'all 0.3s cubic-bezier(0.34,1.56,0.64,1)',
              transform: isSaving ? 'scale(0.97)' : 'scale(1)',
              animation: saveSuccess ? 'celebrate 0.5s ease' : 'none',
            }}
          >
            {isSaving ? (
              <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Saving...</>
            ) : saveSuccess ? (
              <><Check size={18} strokeWidth={3} /> Saved! ✨</>
            ) : (
              <><Save size={18} /> Save Changes</>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Sub-components ── */

function SettingSection({
  icon, title, children, section, collapsed, onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  section: Section;
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="animate-fade-up" style={{ marginBottom: 16 }}>
      <button
        onClick={onToggle}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 14px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: collapsed ? 'var(--radius-md)' : 'var(--radius-md) var(--radius-md) 0 0',
          cursor: 'pointer',
          color: 'var(--text-primary)',
          transition: 'all 0.2s ease',
        }}
      >
        <span style={{ color: 'var(--accent)', display: 'flex' }}>{icon}</span>
        <span style={{ fontSize: 13, fontWeight: 700, flex: 1, textAlign: 'left' }}>{title}</span>
        {collapsed ? <ChevronDown size={16} color="var(--text-tertiary)" /> : <ChevronUp size={16} color="var(--text-tertiary)" />}
      </button>
      {!collapsed && (
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderTop: 'none',
          borderRadius: '0 0 var(--radius-md) var(--radius-md)',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          animation: 'fadeDown 0.25s ease',
        }}>
          {children}
        </div>
      )}
    </div>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>{label.toUpperCase()}</label>
      {children}
    </div>
  );
}

function ToggleRow({
  label, description, checked, onChange, id, style: extraStyle,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  id: string;
  style?: React.CSSProperties;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, ...extraStyle }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
        {description && <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{description}</div>}
      </div>
      <button id={id} onClick={() => onChange(!checked)} aria-checked={checked} role="switch"
        style={{
          width: 48, height: 28, borderRadius: 'var(--radius-pill)',
          background: checked ? 'var(--accent)' : 'var(--border-strong)',
          border: 'none', cursor: 'pointer', position: 'relative',
          transition: 'background 0.25s ease',
          flexShrink: 0,
          boxShadow: checked ? '0 2px 8px rgba(var(--accent-rgb),0.4)' : 'none',
        }}>
        <div style={{
          position: 'absolute', top: 4, left: checked ? 24 : 4,
          width: 20, height: 20, borderRadius: '50%', background: 'white',
          transition: 'left 0.25s cubic-bezier(0.34,1.56,0.64,1)',
          boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
        }} />
      </button>
    </div>
  );
}
