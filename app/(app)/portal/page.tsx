'use client';
import { useState } from 'react';
import { ExternalLink, Copy, CheckCircle2, Globe, Shield, Info, LogIn } from 'lucide-react';
import { useApp } from '@/lib/app-context';

const PORTAL_LINKS = [
  { label: 'Parent Portal Login', url: 'https://sims.sit.ac.in/parentsodd/', desc: 'Main student/parent portal', icon: '🏫' },
  { label: 'Attendance & CIE', url: 'https://sims.sit.ac.in/parentsodd/', desc: 'Check attendance and marks', icon: '📊' },
  { label: 'SIT Official Website', url: 'https://sit.ac.in/', desc: 'College homepage', icon: '🌐' },
  { label: 'VTU Portal', url: 'https://vtu.ac.in/', desc: 'University website & results', icon: '🎓' },
  { label: 'VTU Results', url: 'https://results.vtu.ac.in/', desc: 'Check semester results', icon: '📋' },
];

export default function PortalPage() {
  const { data, updateSettings } = useApp();
  const s = data.settings;
  const [copied, setCopied] = useState<string | null>(null);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(label);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const openPortal = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openPortalWithInstructions = () => {
    // Copy USN to clipboard for easy paste
    navigator.clipboard.writeText(s.usn).catch(() => {});
    window.open(s.portalUrl || 'https://sims.sit.ac.in/parentsodd/', '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="screen">
      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
          College Portal
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
          SIT SIMS Portal · Quick Access
        </p>
      </div>

      {/* Student credentials card */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <div style={{
          background: 'linear-gradient(135deg, var(--accent) 0%, #A855F7 100%)',
          borderRadius: 'var(--radius-lg)',
          padding: 24,
          color: 'white',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', top: -20, right: -20, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
          <div style={{ position: 'absolute', bottom: -30, right: 30, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />

          <div style={{ fontSize: 13, opacity: 0.7, fontWeight: 600, marginBottom: 16, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            🎓 Student ID Card
          </div>

          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', marginBottom: 4 }}>
            {s.name || 'Mohan Rathod'}
          </div>
          <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 16 }}>
            {s.department || 'Computer Science & Engineering'}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {/* USN */}
            <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: '12px 14px' }}>
              <div style={{ fontSize: 10, opacity: 0.6, fontWeight: 600, letterSpacing: '0.06em', marginBottom: 4 }}>USN</div>
              <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.04em', fontFamily: 'monospace' }}>
                {s.usn || '1SI24CI035'}
              </div>
            </div>
            {/* DOB */}
            <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: '12px 14px' }}>
              <div style={{ fontSize: 10, opacity: 0.6, fontWeight: 600, letterSpacing: '0.06em', marginBottom: 4 }}>DATE OF BIRTH</div>
              <div style={{ fontSize: 15, fontWeight: 800, fontFamily: 'monospace' }}>
                {s.dob ? new Date(s.dob + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '07/05/2006'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick copy credentials */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 12 }}>
          📋 Copy Credentials
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            { label: 'USN', value: s.usn || '1SI24CI035', hint: 'Username for portal login' },
            { label: 'Date of Birth', value: s.dob ? new Date(s.dob + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : '07-05-2006', hint: 'Password (DOB format)' },
          ].map(item => (
            <div key={item.label} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '14px 16px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
            }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 2 }}>{item.label}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace', letterSpacing: '0.06em' }}>
                  {item.value}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>{item.hint}</div>
              </div>
              <button
                onClick={() => copyToClipboard(item.value, item.label)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-sm)',
                  background: copied === item.label ? '#22C55E15' : 'var(--accent-light)',
                  border: `1px solid ${copied === item.label ? '#22C55E30' : 'var(--accent)30'}`,
                  color: copied === item.label ? '#22C55E' : 'var(--accent)',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexShrink: 0,
                }}
              >
                {copied === item.label ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                {copied === item.label ? 'Copied!' : 'Copy'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Open Portal button */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <button
          id="open-portal-btn"
          onClick={openPortalWithInstructions}
          className="btn-primary"
          style={{ width: '100%', justifyContent: 'center', padding: '16px 24px', fontSize: 16, borderRadius: 'var(--radius-md)' }}
        >
          <LogIn size={20} />
          Open Portal (USN copied to clipboard)
          <ExternalLink size={16} />
        </button>
        <p style={{ fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'center', marginTop: 8, lineHeight: 1.5 }}>
          Your USN is automatically copied. Paste it as the username.<br />
          Use your Date of Birth as password.
        </p>
      </div>

      {/* Step-by-step guide */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 12 }}>
          📖 Login Instructions
        </div>
        <div style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          padding: 20,
        }}>
          {[
            { step: '1', text: 'Click "Open Portal" above — your USN is copied automatically' },
            { step: '2', text: `Enter USN: ${s.usn || '1SI24CI035'} as your username` },
            { step: '3', text: `Enter your DOB as password (format: DD-MM-YYYY → ${s.dob ? new Date(s.dob + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : '07-05-2006'})` },
            { step: '4', text: 'Check Attendance, CIE marks, and other details' },
          ].map(item => (
            <div key={item.step} style={{ display: 'flex', gap: 12, marginBottom: 12, alignItems: 'flex-start' }}>
              <div style={{
                width: 26, height: 26, borderRadius: '50%',
                background: 'var(--accent)', color: 'white',
                fontSize: 12, fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                {item.step}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, paddingTop: 3 }}>
                {item.text}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick links */}
      <div className="animate-fade-up" style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 12 }}>
          🔗 Quick Links
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {PORTAL_LINKS.map(link => (
            <button
              key={link.url + link.label}
              onClick={() => openPortal(link.url)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '14px 16px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'var(--accent-light)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-surface)'; }}
            >
              <span style={{ fontSize: 20 }}>{link.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{link.label}</div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{link.desc}</div>
              </div>
              <ExternalLink size={16} color="var(--text-tertiary)" />
            </button>
          ))}
        </div>
      </div>

      {/* Security note */}
      <div className="animate-fade-up" style={{
        display: 'flex',
        gap: 10,
        padding: '14px 16px',
        background: '#EFF6FF',
        border: '1px solid #BFDBFE',
        borderRadius: 'var(--radius-md)',
        marginBottom: 32,
      }}>
        <Shield size={16} color="#2563EB" style={{ flexShrink: 0, marginTop: 1 }} />
        <p style={{ fontSize: 12, color: '#1D4ED8', lineHeight: 1.5 }}>
          Your credentials are stored only on your device and never shared. The portal opens in a new browser tab where you log in directly.
        </p>
      </div>
    </div>
  );
}
