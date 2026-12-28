'use client';
import { useState, useRef } from 'react';
import {
  Plus, Pin, PinOff, Trash2, Edit3, Image, Bot,
  BookOpen, AlertCircle, Star, Bell, Search, X, Check
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { Note } from '@/lib/store';

type NoteCategory = 'homework' | 'important' | 'study' | 'reminder';

const CATEGORIES: { id: NoteCategory; label: string; emoji: string; color: string }[] = [
  { id: 'homework',  label: 'Homework',  emoji: '📚', color: '#2563EB' },
  { id: 'important', label: 'Important', emoji: '⭐', color: '#D97706' },
  { id: 'study',     label: 'Study Note',emoji: '🧠', color: '#7C3AED' },
  { id: 'reminder',  label: 'Reminder',  emoji: '🔔', color: '#059669' },
];

export default function NotesPage() {
  const { data, addNote, updateNote, deleteNote, pinNote } = useApp();
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<NoteCategory | 'all'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [aiHelp, setAiHelp] = useState<{ noteId: string; loading: boolean; answer: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // New note form
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<NoteCategory>('study');
  const [newImage, setNewImage] = useState<string | undefined>();

  const notes = data.notes
    .filter(n => {
      const matchSearch = !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase());
      const matchCat = filterCat === 'all' || n.category === filterCat;
      return matchSearch && matchCat;
    })
    .sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, noteId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      if (noteId) {
        updateNote(noteId, { imageBase64: base64 });
      } else {
        setNewImage(base64);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddNote = () => {
    if (!newTitle.trim()) return;
    addNote({
      title: newTitle.trim(),
      content: newContent.trim(),
      category: newCategory,
      isPinned: false,
      imageBase64: newImage,
    });
    setNewTitle(''); setNewContent(''); setNewCategory('study'); setNewImage(undefined);
    setShowAdd(false);
  };

  const handleAiHelp = async (note: Note) => {
    const apiKey = data.settings.aiApiKey;
    if (!apiKey) {
      setAiHelp({ noteId: note.id, loading: false, answer: '⚠️ Add your OpenRouter API key in Profile → AI Settings to use AI help.' });
      return;
    }
    setAiHelp({ noteId: note.id, loading: true, answer: '' });
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey,
          model: data.settings.aiModel,
          messages: [{ role: 'user', content: `Help me understand and explain this note:\n\nTitle: ${note.title}\n\nContent: ${note.content}` }],
        }),
      });
      const d = await res.json();
      setAiHelp({ noteId: note.id, loading: false, answer: d.content || d.error || 'No response.' });
    } catch {
      setAiHelp({ noteId: note.id, loading: false, answer: '❌ Failed to connect to AI.' });
    }
  };

  return (
    <div className="screen">
      {/* Header */}
      <div
        className="subpage-hero"
        style={{
          background:
            'radial-gradient(circle at 86% 35%, rgba(186, 230, 253, 0.45), transparent 46%), linear-gradient(142deg, #4F7BFF 0%, #1D5CE5 58%, #1341B3 100%)',
        }}
      >
        <div style={{ position: 'relative', zIndex: 2, flex: 1, minWidth: 0 }}>
          <h1 className="font-display" style={{ fontSize: 'clamp(1.5rem, 3.2vw, 2.1rem)', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.12 }}>
            Notes
          </h1>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 4 }}>
            {data.notes.filter(n => n.category === 'homework').length} homework · {data.notes.length} total saved
          </p>
          <div style={{ marginTop: 12 }}>
            <button
              id="add-note-btn"
              onClick={() => setShowAdd(!showAdd)}
              className="btn-coin"
              style={{ padding: '7px 14px 7px 14px', fontSize: 12.5 }}
            >
              <Plus size={15} strokeWidth={2.6} style={{ transform: showAdd ? 'rotate(45deg)' : 'none', transition: 'transform 0.2s' }} />
              <span>{showAdd ? 'Close' : 'New Note'}</span>
            </button>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/characters/calm.webp"
          alt=""
          aria-hidden="true"
          className="subpage-hero-mascot"
          style={{ height: 84, marginTop: -8, marginBottom: -6 }}
          draggable={false}
        />
      </div>

      {/* Add note form */}
      {showAdd && (
        <div className="animate-fade-up card" style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>New Note</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="input" placeholder="Title..." value={newTitle} onChange={e => setNewTitle(e.target.value)} autoFocus id="note-title" />
            <textarea className="input" placeholder="Content... (supports markdown: **bold**, - list, `code`)" value={newContent} onChange={e => setNewContent(e.target.value)} rows={4} style={{ resize: 'vertical' }} id="note-content" />
            <select className="input" value={newCategory} onChange={e => setNewCategory(e.target.value as NoteCategory)} id="note-category">
              {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
            </select>

            {/* Image upload */}
            <button
              className="btn-ghost"
              onClick={() => fileRef.current?.click()}
              style={{ justifyContent: 'center' }}
              id="note-image-upload"
            >
              <Image size={16} /> {newImage ? '✅ Image added' : 'Add Image'}
            </button>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => handleImageUpload(e)} />
            {newImage && (
              <div style={{ position: 'relative' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={newImage} alt="preview" style={{ width: '100%', borderRadius: 10, maxHeight: 200, objectFit: 'cover' }} />
                <button
                  onClick={() => setNewImage(undefined)}
                  style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', border: 'none', borderRadius: '50%', width: 28, height: 28, cursor: 'pointer', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn-ghost" onClick={() => setShowAdd(false)} style={{ flex: 1 }} id="cancel-note">Cancel</button>
              <button className="btn-primary" onClick={handleAddNote} style={{ flex: 2 }} id="save-note">Save Note</button>
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="animate-fade-up" style={{ position: 'relative', marginBottom: 14 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
        <input
          className="input"
          placeholder="Search notes..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ paddingLeft: 36 }}
          id="notes-search"
        />
      </div>

      {/* Category filters */}
      <div className="animate-fade-up" style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', marginBottom: 20, paddingBottom: 4 }}>
        <button
          onClick={() => setFilterCat('all')}
          style={{
            padding: '7px 14px', borderRadius: 'var(--radius-pill)', flexShrink: 0,
            border: `1.5px solid ${filterCat === 'all' ? 'var(--accent)' : 'var(--border)'}`,
            background: filterCat === 'all' ? 'var(--accent)' : 'var(--bg-surface)',
            color: filterCat === 'all' ? 'white' : 'var(--text-secondary)',
            fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}
        >
          📋 All ({data.notes.length})
        </button>
        {CATEGORIES.map(c => {
          const count = data.notes.filter(n => n.category === c.id).length;
          return (
            <button
              key={c.id}
              onClick={() => setFilterCat(c.id)}
              style={{
                padding: '7px 14px', borderRadius: 'var(--radius-pill)', flexShrink: 0,
                border: `1.5px solid ${filterCat === c.id ? c.color : 'var(--border)'}`,
                background: filterCat === c.id ? c.color : 'var(--bg-surface)',
                color: filterCat === c.id ? 'white' : 'var(--text-secondary)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer',
              }}
            >
              {c.emoji} {c.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Notes grid */}
      {notes.length === 0 ? (
        <div className="animate-fade-up" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <div style={{ fontSize: 48 }}>📝</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 12 }}>No notes yet</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>Tap + to create your first note</div>
        </div>
      ) : (
        <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {notes.map(note => {
            const cat = CATEGORIES.find(c => c.id === note.category)!;
            const isEditing = editingId === note.id;

            return (
              <div key={note.id} className="animate-fade-up" style={{
                background: 'var(--bg-surface)',
                border: `1px solid ${note.isPinned ? cat.color + '40' : 'var(--border)'}`,
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                boxShadow: note.isPinned ? `0 4px 20px ${cat.color}15` : 'none',
              }}>
                {/* Note image */}
                {note.imageBase64 && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={note.imageBase64} alt={note.title} style={{ width: '100%', maxHeight: 180, objectFit: 'cover' }} />
                )}

                <div style={{ padding: '16px' }}>
                  {/* Header */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{
                          padding: '2px 8px', borderRadius: 'var(--radius-pill)',
                          background: cat.color + '15', color: cat.color,
                          fontSize: 10, fontWeight: 700,
                        }}>
                          {cat.emoji} {cat.label}
                        </span>
                        {note.isPinned && <Pin size={12} color={cat.color} />}
                      </div>
                      {isEditing ? (
                        <input
                          className="input"
                          defaultValue={note.title}
                          onBlur={e => updateNote(note.id, { title: e.target.value })}
                          style={{ marginTop: 8, fontWeight: 700, fontSize: 15 }}
                          autoFocus
                        />
                      ) : (
                        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginTop: 6 }}>
                          {note.title}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div style={{ display: 'flex', gap: 6, marginLeft: 8 }}>
                      <button
                        onClick={() => pinNote(note.id)}
                        aria-label="Pin note"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: note.isPinned ? cat.color : 'var(--text-tertiary)', padding: 4 }}
                      >
                        {note.isPinned ? <PinOff size={15} /> : <Pin size={15} />}
                      </button>
                      <button
                        onClick={() => setEditingId(isEditing ? null : note.id)}
                        aria-label="Edit note"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: isEditing ? 'var(--accent)' : 'var(--text-tertiary)', padding: 4 }}
                      >
                        {isEditing ? <Check size={15} /> : <Edit3 size={15} />}
                      </button>
                      <button
                        onClick={() => deleteNote(note.id)}
                        aria-label="Delete note"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 4 }}
                        onMouseEnter={e => (e.currentTarget.style.color = '#EF4444')}
                        onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-tertiary)')}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Content */}
                  {isEditing ? (
                    <textarea
                      className="input"
                      defaultValue={note.content}
                      onBlur={e => { updateNote(note.id, { content: e.target.value }); setEditingId(null); }}
                      rows={4}
                      style={{ resize: 'vertical', marginBottom: 8 }}
                    />
                  ) : (
                    <div style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                      lineHeight: 1.6,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      marginBottom: note.content ? 12 : 0,
                    }}>
                      {note.content}
                    </div>
                  )}

                  {/* AI Help */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      onClick={() => handleAiHelp(note)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '6px 12px', borderRadius: 'var(--radius-pill)',
                        background: 'var(--accent-light)', border: 'none',
                        color: 'var(--accent)', fontSize: 11, fontWeight: 700, cursor: 'pointer',
                      }}
                    >
                      <Bot size={13} />
                      Ask AI
                    </button>
                    <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                      {new Date(note.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                  </div>

                  {/* AI answer */}
                  {aiHelp?.noteId === note.id && (
                    <div style={{
                      marginTop: 12,
                      padding: '12px',
                      background: 'var(--bg-base)',
                      border: '1px solid var(--accent)20',
                      borderRadius: 10,
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      lineHeight: 1.6,
                      position: 'relative',
                    }}>
                      <button
                        onClick={() => setAiHelp(null)}
                        style={{ position: 'absolute', top: 6, right: 6, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}
                      >
                        <X size={12} />
                      </button>
                      <span style={{ color: 'var(--accent)', fontWeight: 700, fontSize: 11 }}>🤖 AI Help: </span>
                      {aiHelp.loading ? '⏳ Thinking...' : aiHelp.answer}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ height: 16 }} />
    </div>
  );
}
