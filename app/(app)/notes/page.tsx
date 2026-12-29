'use client';

import { Suspense, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Plus,
  Search,
  Pin,
  Star,
  Trash2,
  Pencil,
  Paperclip,
  FileText,
  Download,
  Share2,
  Sparkles,
  Image as ImageIcon,
  X,
  Loader2,
  FolderOpen,
  Bookmark,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import type { Note, NoteAttachment } from '@/lib/store';
import { SUBJECTS, type SubjectCode } from '@/lib/timetable-data';
import { sendAIMessage } from '@/lib/ai-client';
import { CompactHeader } from '@/components/ui/CompactHeader';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { AcademicLibraryView } from '@/components/library/AcademicLibraryView';

type NotesTab = 'notes' | 'library' | 'bookmarks';

const CATEGORIES: Array<{ id: Note['category'] | 'all' | 'favorites'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'study', label: 'Study' },
  { id: 'homework', label: 'Homework' },
  { id: 'important', label: 'Important' },
  { id: 'reminder', label: 'Reminder' },
];

const CAT_COLORS: Record<Note['category'], string> = {
  homework: '#1D5CE5',
  important: '#EF4444',
  study: '#10B981',
  reminder: '#F59E0B',
};

const MAX_PDF_BYTES = 1_200_000;
const MAX_IMG_BYTES = 800_000;

function NotesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: NotesTab =
    tabParam === 'library' || tabParam === 'bookmarks' ? tabParam : 'notes';

  const setActiveTab = (tab: NotesTab) => {
    const params = new URLSearchParams();
    if (tab !== 'notes') {
      params.set('tab', tab);
    }
    const qs = params.toString();
    router.replace(qs ? `/notes?${qs}` : '/notes', { scroll: false });
  };

  const { data, isLoaded, addNote, updateNote, deleteNote, pinNote, toggleFavoriteNote } = useApp();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Note['category'] | 'all' | 'favorites'>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<Note['category']>('study');
  const [subjectId, setSubjectId] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [pdfAttachment, setPdfAttachment] = useState<NoteAttachment | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [aiNote, setAiNote] = useState<Note | null>(null);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNeedsKey, setAiNeedsKey] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const imgInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const subjects = Object.values(SUBJECTS);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.notes]
      .filter((n) => {
        if (categoryFilter === 'favorites' && !n.isFavorite) return false;
        if (categoryFilter !== 'all' && categoryFilter !== 'favorites' && n.category !== categoryFilter) {
          return false;
        }
        if (subjectFilter !== 'all' && n.subjectId !== subjectFilter) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          (n.subjectId ? (SUBJECTS[n.subjectId]?.shortName || '').toLowerCase().includes(q) : false)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [data.notes, search, categoryFilter, subjectFilter]);

  const openNew = () => {
    setEditingNoteId(null);
    setTitle('');
    setContent('');
    setCategory('study');
    setSubjectId('');
    setImageBase64(undefined);
    setPdfAttachment(undefined);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditingNoteId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
    setSubjectId(note.subjectId || '');
    setImageBase64(note.imageBase64);
    setPdfAttachment(note.pdfAttachment);
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSave = () => {
    if (!title.trim() && !content.trim() && !pdfAttachment && !imageBase64) {
      setFormError('Add a title, note text, or attachment first.');
      return;
    }
    const payload = {
      title: title.trim() || 'Untitled Note',
      content: content.trim(),
      category,
      subjectId: (subjectId || undefined) as SubjectCode | undefined,
      isPinned: editingNoteId ? data.notes.find((n) => n.id === editingNoteId)?.isPinned ?? false : false,
      isFavorite: editingNoteId ? data.notes.find((n) => n.id === editingNoteId)?.isFavorite ?? false : false,
      imageBase64,
      pdfAttachment,
    };

    if (editingNoteId) {
      updateNote(editingNoteId, payload);
      showToast('Note updated');
    } else {
      addNote(payload);
      showToast('Note saved');
    }
    setEditorOpen(false);
  };

  const handlePdfPick = (file: File) => {
    if (file.type !== 'application/pdf') {
      setFormError('Please select a PDF file.');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setFormError('PDF must be under 1.2 MB to store safely offline on this device.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormError(null);
      setPdfAttachment({
        name: file.name,
        size: file.size,
        dataUrl: String(reader.result),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleImagePick = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setFormError('Please pick a valid image file.');
      return;
    }
    if (file.size > MAX_IMG_BYTES) {
      setFormError('Image must be under 800 KB for offline storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormError(null);
      setImageBase64(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const handleShare = async (note: Note) => {
    const subLabel = note.subjectId ? ` [${SUBJECTS[note.subjectId]?.shortName || note.subjectId}]` : '';
    const shareText = `${note.title}${subLabel}\n\n${note.content}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: note.title, text: shareText });
        return;
      } catch {
        // Fallback to clipboard below if dismissed or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('Note copied to clipboard');
    } catch {
      showToast('Sharing unavailable on this browser');
    }
  };

  const handleAskAI = async (note: Note) => {
    setAiNote(note);
    setAiResponse('');
    setAiNeedsKey(false);
    setAiLoading(true);
    const prompt = `Explain and summarize these student study notes concisely with key exam points and 2 practice questions.\n\nTitle: ${note.title}\nSubject: ${note.subjectId || 'General'}\nContent:\n${note.content || '(No body text — attachment only)'}`;
    const res = await sendAIMessage(
      data.settings.aiApiKey || '',
      data.settings.aiModel,
      [{ role: 'user', content: prompt }],
      'You are a concise study tutor helping engineering students revise efficiently.',
      {
        stream: true,
        onChunk: (partial) => setAiResponse(partial),
      }
    );
    if (res.error) {
      setAiResponse(res.error);
      setAiNeedsKey(Boolean(res.needsKey));
    } else if (res.content) {
      setAiResponse(res.content);
    }
    setAiLoading(false);
  };

  const downloadAttachment = (att: NoteAttachment) => {
    const a = document.createElement('a');
    a.href = att.dataUrl;
    a.download = att.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (!isLoaded) {
    return (
      <div className="screen">
        <div className="skeleton" style={{ height: 100, borderRadius: 20, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 44, borderRadius: 12, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 140, borderRadius: 16 }} />
      </div>
    );
  }

  return (
    <div className="screen">
      <CompactHeader
        eyebrow={activeTab === 'notes' ? 'Offline Study Library' : 'Google Drive Archive'}
        title={
          activeTab === 'library'
            ? 'Academic Library'
            : activeTab === 'bookmarks'
              ? 'Bookmarked Resources'
              : 'Notes'
        }
        subtitle={
          activeTab === 'notes'
            ? `${data.notes.length} saved · ${data.notes.filter((n) => n.isFavorite).length} favorites`
            : activeTab === 'library'
              ? 'Browse Drive folders, notes, labs & papers'
              : 'Saved study resources from Academic Library'
        }
        mascotSrc="/characters/study.webp"
        action={
          activeTab === 'notes' ? (
            <button
              type="button"
              onClick={openNew}
              style={{
                minHeight: 40,
                padding: '0 13px',
                borderRadius: 12,
                background: '#FACC15',
                color: '#1E293B',
                border: 'none',
                fontSize: 12.5,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                cursor: 'pointer',
              }}
            >
              <Plus size={15} /> New
            </button>
          ) : (
            <Link
              href="/library"
              style={{
                minHeight: 40,
                padding: '0 12px',
                borderRadius: 12,
                background: 'rgba(255,255,255,0.2)',
                border: '1px solid rgba(255,255,255,0.32)',
                color: '#FFFFFF',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              <FolderOpen size={14} /> Full view
            </Link>
          )
        }
      />

      {/* Segmented Tabs: My Notes | Academic Library | Bookmarks */}
      <div
        role="tablist"
        aria-label="Notes and Library views"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 4,
          padding: 4,
          borderRadius: 12,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          marginBottom: 14,
        }}
      >
        {(
          [
            { id: 'notes' as const, label: 'My Notes', icon: FileText },
            { id: 'library' as const, label: 'Academic Library', icon: FolderOpen },
            { id: 'bookmarks' as const, label: 'Bookmarks', icon: Bookmark },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              style={{
                minHeight: 38,
                padding: '0 8px',
                borderRadius: 9,
                border: 'none',
                background: isActive ? 'var(--accent)' : 'transparent',
                color: isActive ? '#FFFFFF' : 'var(--text-secondary)',
                fontSize: 12,
                fontWeight: isActive ? 700 : 600,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <Icon size={14} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'library' && <AcademicLibraryView basePath="/notes" />}
      {activeTab === 'bookmarks' && <AcademicLibraryView basePath="/notes" bookmarksOnly />}

      {activeTab === 'notes' && (
        <>
      {/* Search + Subject Filter */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <div
          style={{
            flex: '1 1 200px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            minHeight: 44,
            padding: '0 12px',
            borderRadius: 12,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          <Search size={16} color="var(--text-tertiary)" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes or subjects…"
            style={{
              flex: 1,
              background: 'none',
              border: 'none',
              outline: 'none',
              fontSize: 13.5,
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)',
              minWidth: 0,
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 4 }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <select
          className="input"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          aria-label="Filter by subject"
          style={{ flex: '0 1 160px', minHeight: 44, borderRadius: 12, fontSize: 13 }}
        >
          <option value="all">All Subjects</option>
          {subjects.map((sub) => (
            <option key={sub.id} value={sub.id}>{sub.shortName}</option>
          ))}
        </select>
      </div>

      {/* Category & Favorites Strip */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          overflowX: 'auto',
          paddingBottom: 6,
          marginBottom: 10,
          scrollbarWidth: 'none',
        }}
      >
        {CATEGORIES.map((cat) => {
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              style={{
                minHeight: 38,
                padding: '0 13px',
                borderRadius: 999,
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                background: active ? 'var(--accent)' : 'var(--bg-surface)',
                color: active ? '#FFFFFF' : 'var(--text-secondary)',
                fontSize: 12.5,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '28px 16px' }}>
          <FileText size={28} color="var(--text-tertiary)" style={{ margin: '0 auto 8px' }} />
          <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text-primary)' }}>
            No matching notes
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 4 }}>
            Create a note with text, photos, or a PDF attachment.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 10,
          }}
        >
          {filteredNotes.map((note) => {
            const sub = note.subjectId ? SUBJECTS[note.subjectId] : null;
            return (
              <article
                key={note.id}
                className="card"
                style={{
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  borderRadius: 16,
                  borderColor: note.isPinned ? 'rgba(var(--accent-rgb), 0.35)' : 'var(--border)',
                }}
              >
                {/* Title + Meta */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <h2
                      className="font-display"
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        lineHeight: 1.25,
                      }}
                    >
                      {note.title}
                    </h2>
                    <div
                      style={{
                        fontSize: 11,
                        color: 'var(--text-tertiary)',
                        marginTop: 2,
                      }}
                    >
                      <span style={{ color: CAT_COLORS[note.category], fontWeight: 700 }}>
                        {note.category.toUpperCase()}
                      </span>
                      {sub ? ` · ${sub.shortName}` : ''}
                      {` · ${new Date(note.updatedAt).toLocaleDateString()}`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteNote(note.id)}
                      aria-label={note.isFavorite ? 'Remove favorite' : 'Mark favorite'}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 9,
                        border: 'none',
                        background: 'transparent',
                        color: note.isFavorite ? '#F59E0B' : 'var(--text-tertiary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Star size={16} fill={note.isFavorite ? '#F59E0B' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => pinNote(note.id)}
                      aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 9,
                        border: 'none',
                        background: 'transparent',
                        color: note.isPinned ? 'var(--accent)' : 'var(--text-tertiary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Pin size={15} fill={note.isPinned ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>

                {note.content && (
                  <p
                    style={{
                      fontSize: 13,
                      lineHeight: 1.5,
                      color: 'var(--text-secondary)',
                      whiteSpace: 'pre-wrap',
                      display: '-webkit-box',
                      WebkitLineClamp: 4,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {note.content}
                  </p>
                )}

                {note.imageBase64 && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={note.imageBase64}
                    alt={note.title}
                    style={{
                      width: '100%',
                      maxHeight: 140,
                      objectFit: 'cover',
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                    }}
                  />
                )}

                {note.pdfAttachment && (
                  <button
                    type="button"
                    onClick={() => downloadAttachment(note.pdfAttachment!)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-primary)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <Paperclip size={14} color="var(--accent)" />
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {note.pdfAttachment.name}
                    </span>
                    <Download size={14} color="var(--text-tertiary)" />
                  </button>
                )}

                {/* Action Row */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderTop: '1px solid var(--border)',
                    paddingTop: 8,
                    marginTop: 'auto',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleAskAI(note)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      minHeight: 36,
                      padding: '0 10px',
                      borderRadius: 9,
                      border: 'none',
                      background: 'var(--accent-light)',
                      color: 'var(--accent)',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Sparkles size={13} /> Ask AI
                  </button>

                  <div style={{ display: 'flex', gap: 2 }}>
                    <button
                      type="button"
                      onClick={() => handleShare(note)}
                      aria-label="Share note"
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 9,
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Share2 size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      aria-label="Edit note"
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 9,
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(note)}
                      aria-label="Delete note"
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 9,
                        border: 'none',
                        background: 'transparent',
                        color: '#EF4444',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Note Editor Modal */}
      {editorOpen && (
        <div className="modal-overlay" onClick={() => setEditorOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 480, maxHeight: '88dvh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 className="font-display" style={{ fontSize: 17, fontWeight: 700 }}>
                {editingNoteId ? 'Edit Note' : 'New Note'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close editor"
                style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 6 }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                className="input"
                placeholder="Note title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                <select
                  className="input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Note['category'])}
                >
                  <option value="study">Study</option>
                  <option value="homework">Homework</option>
                  <option value="important">Important</option>
                  <option value="reminder">Reminder</option>
                </select>
                <select
                  className="input"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                >
                  <option value="">General</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>{sub.shortName}</option>
                  ))}
                </select>
              </div>

              <textarea
                className="input"
                placeholder="Write your notes here…"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={5}
                style={{ resize: 'vertical', minHeight: 110 }}
              />

              {/* Attachments */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  ref={imgInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImagePick(f);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept="application/pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePdfPick(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  style={{
                    minHeight: 40,
                    padding: '0 12px',
                    borderRadius: 10,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                  }}
                >
                  <ImageIcon size={14} /> {imageBase64 ? 'Change Image' : 'Attach Image'}
                </button>
                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  style={{
                    minHeight: 40,
                    padding: '0 12px',
                    borderRadius: 10,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                  }}
                >
                  <Paperclip size={14} /> {pdfAttachment ? 'Change PDF' : 'Attach PDF'}
                </button>
              </div>

              {(imageBase64 || pdfAttachment) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
                  {imageBase64 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Image attached</span>
                      <button type="button" onClick={() => setImageBase64(undefined)} style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                        Remove
                      </button>
                    </div>
                  )}
                  {pdfAttachment && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>PDF: {pdfAttachment.name}</span>
                      <button type="button" onClick={() => setPdfAttachment(undefined)} style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              )}

              {formError && (
                <p style={{ fontSize: 12, color: '#EF4444', fontWeight: 600 }}>{formError}</p>
              )}

              <button
                type="button"
                onClick={handleSave}
                style={{
                  minHeight: 44,
                  borderRadius: 12,
                  border: 'none',
                  background: 'var(--accent)',
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                  marginTop: 4,
                }}
              >
                {editingNoteId ? 'Save Changes' : 'Save Note'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Explanation Sheet */}
      {aiNote && (
        <div className="modal-overlay" onClick={() => setAiNote(null)}>
          <div className="modal-card" style={{ maxWidth: 480, maxHeight: '80dvh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className="font-display" style={{ fontSize: 16, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={16} color="var(--accent)" /> AI Summary
              </span>
              <button
                type="button"
                onClick={() => setAiNote(null)}
                aria-label="Close AI summary"
                style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 6 }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 10 }}>{aiNote.title}</div>
            {aiLoading && !aiResponse ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-secondary)', padding: '16px 0' }}>
                <Loader2 size={16} className="animate-spin" /> Summarizing…
              </div>
            ) : (
              <div style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                {aiResponse}
              </div>
            )}
            {aiNeedsKey && (
              <Link
                href="/profile/ai"
                style={{ display: 'inline-block', marginTop: 12, fontSize: 12.5, fontWeight: 700, color: 'var(--accent)' }}
              >
                Configure AI Key in Profile →
              </Link>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete note?"
        description={`"${deleteTarget?.title || 'This note'}" will be removed from this device.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteNote(deleteTarget.id);
          setDeleteTarget(null);
          showToast('Note deleted');
        }}
      />

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 'calc(var(--nav-height) + 14px + env(safe-area-inset-bottom))',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--text-primary)',
            color: 'var(--text-inverse)',
            padding: '8px 16px',
            borderRadius: 999,
            fontSize: 12.5,
            fontWeight: 600,
            zIndex: 120,
            whiteSpace: 'nowrap',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function NotesPage() {
  return (
    <Suspense
      fallback={
        <div className="screen">
          <div className="skeleton" style={{ height: 100, borderRadius: 20, marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 44, borderRadius: 12, marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 140, borderRadius: 16 }} />
        </div>
      }
    >
      <NotesPageContent />
    </Suspense>
  );
}
