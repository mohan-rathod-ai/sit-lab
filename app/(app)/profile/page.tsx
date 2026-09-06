'use client';
import { useState, useRef, useEffect } from 'react';
import {
  User, School, Bell, Palette, Bot, Database, ChevronRight,
  Sun, Moon, Monitor, Zap, Check, Eye, EyeOff, LogOut,
  AlarmClock, BedDouble, Volume2, Upload, Play, X, Shield,
  CreditCard, Lock, Wifi, WifiOff, RefreshCw
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { UserSettings } from '@/lib/store';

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
  // ── FREE MODELS ────────────────────────────────────────────────────────
  { value: 'meta-llama/llama-3.2-3b-instruct:free',               label: '🆓 Llama 3.2 3B  — Fast & Free'         },
  { value: 'meta-llama/llama-3.1-8b-instruct:free',               label: '🆓 Llama 3.1 8B  — Smart & Free'        },
  { value: 'meta-llama/llama-3.3-70b-instruct:free',              label: '🆓 Llama 3.3 70B — Best Free'           },
  { value: 'google/gemma-2-9b-it:free',                           label: '🆓 Google Gemma 2 9B — Free'            },
  { value: 'google/gemma-3-1b-it:free',                           label: '🆓 Google Gemma 3 1B — Tiny & Fast'     },
  { value: 'google/gemma-3-12b-it:free',                          label: '🆓 Google Gemma 3 12B — Free'           },
  { value: 'google/gemma-3-27b-it:free',                          label: '🆓 Google Gemma 3 27B — Free Large'     },
  { value: 'deepseek/deepseek-r1-0528:free',                      label: '🆓 DeepSeek R1 — Reasoning Free'        },
  { value: 'deepseek/deepseek-r1-0528-qwen3-8b:free',             label: '🆓 DeepSeek R1 Qwen3 8B — Free'        },
  { value: 'deepseek/deepseek-chat-v3-0324:free',                 label: '🆓 DeepSeek V3 Chat — Free'             },
  { value: 'qwen/qwen-2-7b-instruct:free',                        label: '🆓 Qwen 2 7B — Free'                    },
  { value: 'qwen/qwen3-8b:free',                                  label: '🆓 Qwen 3 8B — Free'                    },
  { value: 'qwen/qwen3-14b:free',                                 label: '🆓 Qwen 3 14B — Free'                   },
  { value: 'qwen/qwen3-30b-a3b:free',                             label: '🆓 Qwen 3 30B MoE — Free'              },
  { value: 'mistralai/mistral-small-3.2-24b-instruct:free',       label: '🆓 Mistral Small 24B — Free'            },
  { value: 'mistralai/devstral-small:free',                       label: '🆓 Mistral Devstral — Code Free'        },
  { value: 'microsoft/phi-3-mini-128k-instruct:free',             label: '🆓 Phi-3 Mini 128k — Free'              },
  { value: 'microsoft/phi-3-medium-128k-instruct:free',           label: '🆓 Phi-3 Medium 128k — Free'            },
  { value: 'microsoft/phi-4:free',                                label: '🆓 Phi-4 — Free'                        },
  { value: 'nvidia/llama-3.1-nemotron-70b-instruct:free',         label: '🆓 NVIDIA Nemotron 70B — Free'          },
  // ── PAID — OPENAI ──────────────────────────────────────────────────────
  { value: 'openai/gpt-4o',                                       label: '💎 GPT-4o — OpenAI'                      },
  { value: 'openai/gpt-4o-mini',                                  label: '💎 GPT-4o Mini — OpenAI'                 },
  { value: 'openai/gpt-4.1',                                      label: '💎 GPT-4.1 — OpenAI'                     },
  { value: 'openai/gpt-4.1-mini',                                 label: '💎 GPT-4.1 Mini — OpenAI'               },
  { value: 'openai/o3-mini',                                      label: '💎 o3 Mini — OpenAI Reasoning'           },
  { value: 'openai/o4-mini',                                      label: '💎 o4 Mini — OpenAI Reasoning'           },
  // ── PAID — ANTHROPIC ───────────────────────────────────────────────────
  { value: 'anthropic/claude-opus-4',                             label: '💎 Claude Opus 4 — Best'                 },
  { value: 'anthropic/claude-sonnet-4-5',                         label: '💎 Claude Sonnet 4.5'                    },
  { value: 'anthropic/claude-sonnet-4',                           label: '💎 Claude Sonnet 4'                      },
  { value: 'anthropic/claude-haiku-3-5',                          label: '💎 Claude Haiku 3.5 — Fast'              },
  // ── PAID — GOOGLE ──────────────────────────────────────────────────────
  { value: 'google/gemini-2.5-pro',                               label: '💎 Gemini 2.5 Pro — Google'              },
  { value: 'google/gemini-2.5-flash',                             label: '💎 Gemini 2.5 Flash — Google'            },
  { value: 'google/gemini-2.0-flash-001',                         label: '💎 Gemini 2.0 Flash — Google'            },
  // ── PAID — META LLAMA ──────────────────────────────────────────────────
  { value: 'meta-llama/llama-3.1-405b-instruct',                  label: '💎 Llama 3.1 405B — Largest'            },
  { value: 'meta-llama/llama-3.3-70b-instruct',                   label: '💎 Llama 3.3 70B — Paid'                },
  // ── PAID — DEEPSEEK ────────────────────────────────────────────────────
  { value: 'deepseek/deepseek-r1',                                label: '💎 DeepSeek R1 — Full Reasoning'         },
  { value: 'deepseek/deepseek-chat',                              label: '💎 DeepSeek V3 Chat — Paid'              },
  // ── PAID — MISTRAL ─────────────────────────────────────────────────────
  { value: 'mistralai/mistral-large',                             label: '💎 Mistral Large 2'                      },
  { value: 'mistralai/codestral-2501',                            label: '💎 Mistral Codestral — Code'             },
  // ── CUSTOM ─────────────────────────────────────────────────────────────
  { value: 'custom',                                              label: '⚙️ Custom model ID...'                   },
];

export default function ProfilePage() {
  const { data, isLoaded, updateSettings } = useApp();
  // Guard against SSR/unhydrated state
  const s = isLoaded ? { ...data.settings, sounds: data.settings.sounds ?? {} } : null;
  const [showKey, setShowKey] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [customModel, setCustomModel] = useState('');
  const alarmAudioRef = useRef<HTMLAudioElement | null>(null);
  const notifAudioRef = useRef<HTMLAudioElement | null>(null);
  const alarmFileRef = useRef<HTMLInputElement>(null);
  const notifFileRef = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<UserSettings>) => updateSettings(patch);

  // Return loading skeleton until data is hydrated
  if (!isLoaded || !s) {
    return (
      <div style={{ padding: 24 }}>
        <div style={{ height: 28, width: '50%', background: 'var(--border)', borderRadius: 8, marginBottom: 12 }} />
        <div style={{ height: 120, background: 'var(--border)', borderRadius: 16, marginBottom: 20 }} />
        <div style={{ height: 80, background: 'var(--border)', borderRadius: 12, marginBottom: 12 }} />
        <div style={{ height: 80, background: 'var(--border)', borderRadius: 12 }} />
      </div>
    );
  }

  const testConnection = async () => {
    if (!s.aiApiKey) { setTestResult('❌ No API key configured'); return; }
    setTestResult('⏳ Testing...');
    try {
      const res = await fetch(`/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: s.aiApiKey,
          model: s.aiModel,
          messages: [{ role: 'user', content: 'Say "Connection successful!" in 5 words.' }],
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setTestResult(`✅ ${d.content?.slice(0, 60) || 'Connected!'}`);
      } else {
        setTestResult('❌ Connection failed — check your key');
      }
    } catch {
      setTestResult('❌ Network error');
    }
    setTimeout(() => setTestResult(null), 6000);
  };

  const handleSoundUpload = (type: 'alarm' | 'notif', file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      if (type === 'alarm') {
        update({ sounds: { ...s.sounds, alarmSoundBase64: base64, alarmSoundName: file.name, alarmSoundType: file.type } });
      } else {
        update({ sounds: { ...s.sounds, notifSoundBase64: base64, notifSoundName: file.name, notifSoundType: file.type } });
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
      update({ sounds: { ...s.sounds, alarmSoundBase64: undefined, alarmSoundName: undefined } });
    } else {
      update({ sounds: { ...s.sounds, notifSoundBase64: undefined, notifSoundName: undefined } });
    }
  };

  return (
    <div className="screen">
      <div className="animate-fade-up" style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>Profile</h1>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>Settings & Preferences</p>
      </div>

      {/* Student ID Card */}
      <div className="animate-fade-up" style={{
        background: 'linear-gradient(135deg, var(--accent) 0%, #A855F7 100%)',
        borderRadius: 'var(--radius-lg)',
        padding: 24,
        color: 'white',
        marginBottom: 24,
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', top: -20, right: -20, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 60, height: 60, borderRadius: '50%',
            background: 'rgba(255,255,255,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 24, fontWeight: 800, flexShrink: 0,
            border: '2px solid rgba(255,255,255,0.3)',
          }}>
            {(s.name || 'S').charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1 }}>
            <input
              style={{ background: 'transparent', border: 'none', color: 'white', fontSize: 18, fontWeight: 800, width: '100%', outline: 'none' }}
              value={s.name}
              onChange={e => update({ name: e.target.value })}
              placeholder="Your name"
              id="profile-name-input"
            />
            <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2 }}>
              {s.usn || '1SI24CI035'} · {s.year || '3rd Year'} · {s.department?.split(' ')[0] || 'CSE'}
            </div>
          </div>
        </div>
      </div>

      {/* Personal Info */}
      <SettingSection icon={<User size={16} />} title="Personal Info">
        <FieldRow label="Full Name">
          <input className="input" value={s.name} onChange={e => update({ name: e.target.value })} placeholder="Full name" id="setting-name" />
        </FieldRow>
        <FieldRow label="USN (University Seat Number)">
          <input className="input" value={s.usn} onChange={e => update({ usn: e.target.value })} placeholder="1SI24CI035" id="setting-usn"
            style={{ fontFamily: 'monospace', letterSpacing: '0.06em', fontWeight: 700 }} />
        </FieldRow>
        <FieldRow label="Date of Birth">
          <input className="input" type="date" value={s.dob} onChange={e => update({ dob: e.target.value })} id="setting-dob" />
        </FieldRow>
        <FieldRow label="Year">
          <select className="input" value={s.year} onChange={e => update({ year: e.target.value })} id="setting-year">
            <option>1st Year</option>
            <option>2nd Year</option>
            <option>3rd Year</option>
            <option>4th Year</option>
          </select>
        </FieldRow>
      </SettingSection>

      {/* College */}
      <SettingSection icon={<School size={16} />} title="My College">
        <FieldRow label="College">
          <input className="input" value={s.college} onChange={e => update({ college: e.target.value })} placeholder="College name" id="setting-college" />
        </FieldRow>
        <FieldRow label="Department">
          <input className="input" value={s.department} onChange={e => update({ department: e.target.value })} placeholder="Department" id="setting-dept" />
        </FieldRow>
        <FieldRow label="Semester">
          <input className="input" value={s.semester} onChange={e => update({ semester: e.target.value })} placeholder="e.g. V Semester" id="setting-sem" />
        </FieldRow>
        <FieldRow label="Section">
          <input className="input" value={s.section} onChange={e => update({ section: e.target.value })} placeholder="Section" id="setting-section" />
        </FieldRow>
        <FieldRow label="Lab Group">
          <select className="input" value={s.group} onChange={e => update({ group: e.target.value as 'M1' | 'M2' })} id="setting-group">
            <option value="M1">M1</option>
            <option value="M2">M2</option>
          </select>
        </FieldRow>
        <FieldRow label="Attendance Target">
          <select className="input" value={s.targetAttendance} onChange={e => update({ targetAttendance: parseInt(e.target.value) })} id="setting-attendance-target">
            {[75, 80, 85, 90].map(v => <option key={v} value={v}>{v}%</option>)}
          </select>
        </FieldRow>
      </SettingSection>

      {/* ⏰ Alarm Settings */}
      <SettingSection icon={<AlarmClock size={16} />} title="Morning Alarm (Strict Mode)">
        <ToggleRow
          label="Enable Alarm"
          description="Requires completing morning tasks to dismiss"
          checked={s.alarmEnabled}
          onChange={v => update({ alarmEnabled: v })}
          id="toggle-alarm"
        />
        {s.alarmEnabled && (
          <FieldRow label="Alarm Time">
            <input className="input" type="time" value={s.alarmTime} onChange={e => update({ alarmTime: e.target.value })} id="setting-alarm-time" />
          </FieldRow>
        )}

        {/* Alarm Sound */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em', marginBottom: 8 }}>ALARM SOUND</div>
          {s?.sounds?.alarmSoundBase64 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
              <span style={{ fontSize: 18 }}>🎵</span>
              <span style={{ flex: 1, fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>{s?.sounds?.alarmSoundName || 'Custom sound'}</span>
              <button onClick={() => playSound(s?.sounds?.alarmSoundBase64)} style={{ background: 'var(--accent)', border: 'none', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', color: 'white', fontSize: 11, fontWeight: 600 }}>
                ▶ Test
              </button>
              <button onClick={() => removeSound('alarm')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}>
                <X size={14} />
              </button>
            </div>
          ) : (
            <button className="btn-ghost" onClick={() => alarmFileRef.current?.click()} style={{ width: '100%', justifyContent: 'center' }} id="upload-alarm-sound">
              <Upload size={16} /> Upload Alarm Sound (MP3/WAV)
            </button>
          )}
          <input ref={alarmFileRef} type="file" accept="audio/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleSoundUpload('alarm', f); }} />
        </div>
      </SettingSection>

      {/* 🌙 Sleep Mode */}
      <SettingSection icon={<BedDouble size={16} />} title="Strict Sleep Mode">
        <ToggleRow
          label="Enable Sleep Mode"
          description="Locks the app during sleep hours with a full-screen overlay"
          checked={s.sleepModeEnabled}
          onChange={v => update({ sleepModeEnabled: v })}
          id="toggle-sleep"
        />
        {s.sleepModeEnabled && (
          <>
            <FieldRow label="Sleep Time">
              <input className="input" type="time" value={s.sleepTime} onChange={e => update({ sleepTime: e.target.value })} id="setting-sleep-time" />
            </FieldRow>
            <FieldRow label="Wake Time">
              <input className="input" type="time" value={s.wakeTime} onChange={e => update({ wakeTime: e.target.value })} id="setting-wake-time" />
            </FieldRow>
          </>
        )}
      </SettingSection>

      {/* 🔔 Notification Sound */}
      <SettingSection icon={<Volume2 size={16} />} title="Notification Sound">
        <ToggleRow
          label="Enable Notifications"
          description="Class reminders and task alerts"
          checked={s.notificationsEnabled}
          onChange={v => update({ notificationsEnabled: v })}
          id="toggle-notifications"
        />
        <FieldRow label="Default Reminder">
          <select className="input" value={s.defaultReminderMinutes} onChange={e => update({ defaultReminderMinutes: parseInt(e.target.value) })} id="setting-reminder">
            {[5, 10, 15, 20, 30, 45, 60].map(m => <option key={m} value={m}>{m} minutes before</option>)}
          </select>
        </FieldRow>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em', marginBottom: 8 }}>CUSTOM NOTIFICATION SOUND</div>
          {s?.sounds?.notifSoundBase64 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
              <span style={{ fontSize: 18 }}>🔔</span>
              <span style={{ flex: 1, fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>{s?.sounds?.notifSoundName || 'Custom notification'}</span>
              <button onClick={() => playSound(s?.sounds?.notifSoundBase64)} style={{ background: 'var(--accent)', border: 'none', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', color: 'white', fontSize: 11, fontWeight: 600 }}>
                ▶ Test
              </button>
              <button onClick={() => removeSound('notif')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}>
                <X size={14} />
              </button>
            </div>
          ) : (
            <button className="btn-ghost" onClick={() => notifFileRef.current?.click()} style={{ width: '100%', justifyContent: 'center' }} id="upload-notif-sound">
              <Upload size={16} /> Upload Notification Sound
            </button>
          )}
          <input ref={notifFileRef} type="file" accept="audio/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleSoundUpload('notif', f); }} />
        </div>
      </SettingSection>

      {/* Appearance */}
      <SettingSection icon={<Palette size={16} />} title="Appearance">
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 10 }}>THEME</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {THEMES.map(({ id, label, Icon }) => (
              <button key={id} onClick={() => update({ theme: id as UserSettings['theme'] })} id={`theme-${id}`}
                style={{
                  padding: '12px', borderRadius: 'var(--radius-md)',
                  border: `2px solid ${s.theme === id ? 'var(--accent)' : 'var(--border)'}`,
                  background: s.theme === id ? 'var(--accent)' + '15' : 'var(--bg-surface)',
                  display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
                  color: s.theme === id ? 'var(--accent)' : 'var(--text-secondary)',
                  fontSize: 13, fontWeight: 600, transition: 'all 0.15s ease',
                }}>
                <Icon size={16} /> {label}
                {s.theme === id && <Check size={13} style={{ marginLeft: 'auto' }} />}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 10 }}>ACCENT COLOR</div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {ACCENT_COLORS.map(({ hex, label }) => (
              <button key={hex} onClick={() => update({ accentColor: hex })} aria-label={`${label} accent`} id={`accent-${label.toLowerCase()}`}
                style={{
                  width: 36, height: 36, borderRadius: '50%', background: hex,
                  border: `3px solid ${s.accentColor === hex ? 'var(--text-primary)' : 'transparent'}`,
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'transform 0.2s ease',
                  transform: s.accentColor === hex ? 'scale(1.15)' : 'scale(1)',
                }}>
                {s.accentColor === hex && <Check size={14} color="white" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </div>
        <ToggleRow label="Animations" description="Smooth transitions" checked={s.animationsEnabled} onChange={v => update({ animationsEnabled: v })} id="toggle-animations" />
      </SettingSection>

      {/* AI Settings */}
      <SettingSection icon={<Bot size={16} />} title="AI Assistant (OpenRouter)">
        <div style={{
          padding: '12px 16px', background: 'linear-gradient(135deg, #7C3AED15, #A855F710)',
          border: '1px solid var(--accent)30', borderRadius: 12, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6,
        }}>
          🆓 Get a <strong>free API key</strong> at{' '}
          <a href="https://openrouter.ai" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontWeight: 700 }}>openrouter.ai</a>
          {' '}— supports Mistral, Llama, Gemma for free!
        </div>
        <FieldRow label="API Key">
          <div style={{ position: 'relative' }}>
            <input className="input" type={showKey ? 'text' : 'password'} value={s.aiApiKey}
              onChange={e => update({ aiApiKey: e.target.value })} placeholder="sk-or-v1-..." id="ai-api-key"
              style={{ paddingRight: 42 }} />
            <button onClick={() => setShowKey(!showKey)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}>
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </FieldRow>
        <FieldRow label="Model">
          <select className="input" value={AI_MODELS.find(m => m.value === s.aiModel) ? s.aiModel : 'custom'} 
            onChange={e => update({ aiModel: e.target.value })} id="ai-model-select">
            {AI_MODELS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </FieldRow>
        <button className="btn-ghost" onClick={testConnection} id="test-ai-connection" style={{ width: '100%', justifyContent: 'center' }}>
          <RefreshCw size={15} /> Test Connection
        </button>
        {testResult && (
          <div style={{ textAlign: 'center', fontSize: 13, color: testResult.startsWith('✅') ? '#22C55E' : testResult.startsWith('❌') ? '#EF4444' : 'var(--text-secondary)' }}>
            {testResult}
          </div>
        )}
      </SettingSection>

      {/* Data */}
      <SettingSection icon={<Database size={16} />} title="Data & Backup">
        <button className="btn-ghost" id="export-data-btn" style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }}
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

      <div style={{ marginTop: 16, marginBottom: 40, textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>
        ClassFlow AI · {s.semester}, Section {s.section} · SIT Tumakuru<br />
        <span style={{ opacity: 0.5 }}>v2.0 — Built for Mohan Rathod 🚀</span>
      </div>
    </div>
  );
}

function SettingSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="animate-fade-up" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: 'var(--text-secondary)' }}>
        {icon}
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>{title}</span>
      </div>
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {children}
      </div>
    </div>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>{label}</label>
      {children}
    </div>
  );
}

function ToggleRow({ label, description, checked, onChange, id, style: extraStyle }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void; id: string; style?: React.CSSProperties }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, ...extraStyle }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
        {description && <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{description}</div>}
      </div>
      <button id={id} onClick={() => onChange(!checked)} aria-checked={checked} role="switch"
        style={{
          width: 44, height: 26, borderRadius: 'var(--radius-pill)',
          background: checked ? 'var(--accent)' : 'var(--border-strong)',
          border: 'none', cursor: 'pointer', position: 'relative',
          transition: 'background 0.2s ease', flexShrink: 0,
        }}>
        <div style={{
          position: 'absolute', top: 3, left: checked ? 21 : 3,
          width: 20, height: 20, borderRadius: '50%', background: 'white',
          transition: 'left 0.2s cubic-bezier(0.34,1.56,0.64,1)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        }} />
      </button>
    </div>
  );
}
