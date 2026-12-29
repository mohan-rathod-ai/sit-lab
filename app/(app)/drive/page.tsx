'use client';
import { useEffect, useState } from 'react';
import {
  ExternalLink, FileText, Presentation, Table, Image,
  FolderOpen, Search, Link, Copy, CheckCircle2, Plus
} from 'lucide-react';

interface DriveLink {
  id: string;
  title: string;
  url: string;
  type: 'doc' | 'slides' | 'sheet' | 'pdf' | 'folder' | 'other';
  addedAt: string;
  subject?: string;
  note?: string;
}

const TYPE_CONFIG: Record<DriveLink['type'], { icon: React.ElementType; color: string; label: string; emoji: string }> = {
  doc:     { icon: FileText,     color: '#4285F4', label: 'Google Doc',    emoji: '📄' },
  slides:  { icon: Presentation, color: '#FBBC04', label: 'Slides (PPTX)', emoji: '📊' },
  sheet:   { icon: Table,        color: '#34A853', label: 'Sheet',         emoji: '📋' },
  pdf:     { icon: FileText,     color: '#EA4335', label: 'PDF',           emoji: '📕' },
  folder:  { icon: FolderOpen,   color: '#FBBC04', label: 'Folder',        emoji: '📁' },
  other:   { icon: Link,         color: '#9E9E9E', label: 'Link',          emoji: '🔗' },
};

function detectType(url: string): DriveLink['type'] {
  if (url.includes('document')) return 'doc';
  if (url.includes('presentation')) return 'slides';
  if (url.includes('spreadsheet')) return 'sheet';
  if (url.includes('.pdf') || url.includes('pdf')) return 'pdf';
  if (url.includes('folder')) return 'folder';
  return 'other';
}

const QUICK_LINKS = [
  { title: 'SIT Tumakuru Official Site', url: 'https://sit.ac.in/', type: 'other' as DriveLink['type'], subject: 'College' },
  { title: 'VTU e-Learning Portal', url: 'https://elearning.vtu.ac.in/', type: 'other' as DriveLink['type'], subject: 'VTU' },
  { title: 'NPTEL Online Courses', url: 'https://nptel.ac.in/', type: 'other' as DriveLink['type'], subject: 'Self Study' },
  { title: 'GeeksforGeeks DSA', url: 'https://www.geeksforgeeks.org/data-structures/', type: 'other' as DriveLink['type'], subject: 'DS' },
];

export default function DrivePage() {
  const [links, setLinks] = useState<DriveLink[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    queueMicrotask(() => {
      try {
        const stored = window.localStorage.getItem('classflow_drive_links');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setLinks(parsed);
        }
      } catch {
        // Ignore invalid or blocked localStorage
      }
    });
  }, []);

  const [showAdd, setShowAdd] = useState(false);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [subject, setSubject] = useState('');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState<string | null>(null);

  const saveLinks = (newLinks: DriveLink[]) => {
    setLinks(newLinks);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('classflow_drive_links', JSON.stringify(newLinks));
      } catch {
        // Ignore storage quota or private-mode errors
      }
    }
  };

  const handleAdd = () => {
    if (!url.trim()) return;
    const newLink: DriveLink = {
      id: Date.now().toString(),
      title: title.trim() || url.trim(),
      url: url.trim(),
      type: detectType(url.trim()),
      addedAt: new Date().toISOString(),
      subject: subject || undefined,
      note: note || undefined,
    };
    saveLinks([newLink, ...links]);
    setUrl(''); setTitle(''); setNote(''); setSubject('');
    setShowAdd(false);
  };

  const copyLink = (url: string, id: string) => {
    navigator.clipboard.writeText(url).then(() => { setCopied(id); setTimeout(() => setCopied(null), 2000); });
  };

  const filtered = links.filter(l =>
    !search || l.title.toLowerCase().includes(search.toLowerCase()) || l.subject?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="screen">
      {/* Header */}
      <div className="animate-fade-up" style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>Drive & Links</h1>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
          Google Drive, Slides, Docs, and useful links
        </p>
      </div>

      {/* Integration cards */}
      <div className="animate-fade-up" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 }}>
        {[
          { label: 'Google Drive', url: 'https://drive.google.com', icon: '🗂️', color: '#4285F4' },
          { label: 'Google Slides', url: 'https://slides.google.com', icon: '📊', color: '#FBBC04' },
          { label: 'Google Docs', url: 'https://docs.google.com', icon: '📄', color: '#34A853' },
          { label: 'Google Calendar', url: 'https://calendar.google.com', icon: '📅', color: '#EA4335' },
        ].map(item => (
          <a
            key={item.label}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
              padding: '18px 12px',
              background: 'var(--bg-surface)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              textDecoration: 'none',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = item.color; e.currentTarget.style.background = item.color + '10'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-surface)'; }}
          >
            <div style={{
              width: 44, height: 44, borderRadius: 12,
              background: item.color + '18',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
            }}>
              {item.icon}
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textAlign: 'center' }}>
              {item.label}
            </span>
            <ExternalLink size={12} color={item.color} />
          </a>
        ))}
      </div>

      {/* Add Link */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input className="input" placeholder="Search links..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 34 }} id="drive-search" />
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          id="add-drive-link-btn"
          style={{
            width: 42, height: 42, borderRadius: '50%', background: 'var(--accent)', border: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            flexShrink: 0,
          }}>
          <Plus size={20} color="white" />
        </button>
      </div>

      {showAdd && (
        <div className="animate-fade-up card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>Add Link</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input className="input" placeholder="Paste Google Drive or any URL..." value={url} onChange={e => setUrl(e.target.value)} id="drive-url" autoFocus />
            <input className="input" placeholder="Label / Title (optional)" value={title} onChange={e => setTitle(e.target.value)} id="drive-title" />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="input" placeholder="Subject (e.g. DS, Java)" value={subject} onChange={e => setSubject(e.target.value)} id="drive-subject" />
              <input className="input" placeholder="Note (optional)" value={note} onChange={e => setNote(e.target.value)} id="drive-note" />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-ghost" onClick={() => setShowAdd(false)} style={{ flex: 1 }}>Cancel</button>
              <button className="btn-primary" onClick={handleAdd} style={{ flex: 2 }}>Add Link</button>
            </div>
          </div>
        </div>
      )}

      {/* Quick links */}
      <div className="animate-fade-up" style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 10 }}>
          🔖 Quick Access
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {QUICK_LINKS.map(link => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
                background: 'var(--bg-surface)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)', textDecoration: 'none',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'var(--accent-light)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-surface)'; }}
            >
              <span style={{ fontSize: 20 }}>{TYPE_CONFIG[link.type].emoji}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{link.title}</div>
                <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 1 }}>{link.subject}</div>
              </div>
              <ExternalLink size={14} color="var(--text-tertiary)" />
            </a>
          ))}
        </div>
      </div>

      {/* My links */}
      {filtered.length > 0 && (
        <div className="animate-fade-up">
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 10 }}>
            📂 My Links ({filtered.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map(link => {
              const cfg = TYPE_CONFIG[link.type];
              const Ico = cfg.icon;
              return (
                <div key={link.id} style={{
                  background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px' }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: cfg.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Ico size={18} color={cfg.color} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {link.title}
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                        {link.subject && <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 7px', borderRadius: 'var(--radius-pill)', background: cfg.color + '18', color: cfg.color }}>{link.subject}</span>}
                        <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{cfg.label}</span>
                      </div>
                      {link.note && <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 3, fontStyle: 'italic' }}>{link.note}</div>}
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button onClick={() => copyLink(link.url, link.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied === link.id ? '#22C55E' : 'var(--text-tertiary)', padding: 6 }}>
                        {copied === link.id ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                      </button>
                      <a href={link.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', padding: 6 }}>
                        <ExternalLink size={16} />
                      </a>
                      <button onClick={() => saveLinks(links.filter(l => l.id !== link.id))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 6 }} onMouseEnter={e => (e.currentTarget.style.color = '#EF4444')} onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-tertiary)')}>
                        ✕
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {links.length === 0 && (
        <div style={{ textAlign: 'center', padding: '32px 24px', color: 'var(--text-tertiary)' }}>
          <div style={{ fontSize: 40 }}>🔗</div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 12, color: 'var(--text-primary)' }}>No saved links yet</div>
          <div style={{ fontSize: 13, marginTop: 6 }}>Add Google Drive, Slides, or any study resource</div>
        </div>
      )}
    </div>
  );
}
