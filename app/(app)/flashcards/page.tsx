'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, RotateCw, Trash2, Sparkles, Loader2, X, Check, AlertCircle } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { SUBJECTS } from '@/lib/timetable-data';
import { runAIAnalysis } from '@/lib/ai-client';
import { CompactHeader } from '@/components/ui/CompactHeader';

export default function FlashcardsPage() {
  const { data, isLoaded, addFlashcard, updateFlashcard, deleteFlashcard } = useApp();
  const cards = data.flashcards || [];

  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('DS');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');

  const [aiOpen, setAiOpen] = useState(false);
  const [aiSubject, setAiSubject] = useState('DS');
  const [aiNotes, setAiNotes] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNeedsKey, setAiNeedsKey] = useState(false);

  const filtered = useMemo(
    () => (subjectFilter === 'ALL' ? cards : cards.filter((c) => c.subjectId === subjectFilter)),
    [cards, subjectFilter]
  );

  const current = filtered[activeIndex % Math.max(1, filtered.length)] || null;
  const knownCount = cards.filter((c) => c.mastery > 0).length;

  const handleAdd = () => {
    if (!front.trim() || !back.trim()) return;
    addFlashcard({ subjectId: newSubject, front: front.trim(), back: back.trim() });
    setFront('');
    setBack('');
    setAddOpen(false);
  };

  const handleRate = (gotIt: boolean) => {
    if (!current) return;
    updateFlashcard(current.id, {
      mastery: gotIt ? (current.mastery || 0) + 1 : 0,
      lastReviewed: new Date().toISOString(),
    });
    setFlipped(false);
    setActiveIndex((idx) => (idx + 1) % Math.max(1, filtered.length));
  };

  const handleAIGenerate = async () => {
    if (!aiNotes.trim() || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    setAiNeedsKey(false);

    const res = await runAIAnalysis({
      mode: 'flashcards',
      subject: SUBJECTS[aiSubject as keyof typeof SUBJECTS]?.name || aiSubject,
      content: aiNotes.trim(),
      apiKey: data.settings.aiApiKey || undefined,
      model: data.settings.aiModel,
    });

    if (res.error) {
      setAiError(res.error);
      setAiNeedsKey(Boolean(res.needsKey));
      setAiLoading(false);
      return;
    }

    // Parse simple Q:/A: or JSON pairs safely
    const text = res.content || '';
    let added = 0;
    try {
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed)) {
          for (const item of parsed.slice(0, 8)) {
            if (item?.front && item?.back) {
              addFlashcard({
                subjectId: aiSubject,
                front: String(item.front).trim(),
                back: String(item.back).trim(),
              });
              added++;
            }
          }
        }
      }
    } catch {
      // Fallback to Q/A line parser below
    }

    if (added === 0) {
      const blocks = text.split(/\n{2,}/);
      for (const block of blocks) {
        const qMatch = block.match(/Q[:.]\s*(.+)/i);
        const aMatch = block.match(/A[:.]\s*([\s\S]+)/i);
        if (qMatch && aMatch) {
          addFlashcard({
            subjectId: aiSubject,
            front: qMatch[1].trim(),
            back: aMatch[1].trim(),
          });
          added++;
        }
      }
    }

    if (added === 0) {
      setAiError('Could not parse flashcards from the response. Try pasting clearer bullet points.');
    } else {
      setAiNotes('');
      setAiOpen(false);
    }
    setAiLoading(false);
  };

  if (!isLoaded) {
    return (
      <div className="screen screen-narrow">
        <div className="skeleton" style={{ height: 100, borderRadius: 20 }} />
      </div>
    );
  }

  return (
    <div className="screen screen-narrow" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CompactHeader
        eyebrow="Active Recall"
        title="Flashcards"
        subtitle={`${cards.length} cards · ${knownCount} mastered`}
        backHref="/home"
        action={
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              style={{
                minHeight: 40,
                padding: '0 10px',
                borderRadius: 12,
                background: '#FACC15',
                color: '#1E293B',
                border: 'none',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={14} /> AI
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'rgba(255,255,255,0.2)',
                color: '#FFFFFF',
                border: '1px solid rgba(255,255,255,0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
              aria-label="Add flashcard"
            >
              <Plus size={17} />
            </button>
          </div>
        }
      />

      {/* Deck Filter */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
        <button
          type="button"
          onClick={() => { setSubjectFilter('ALL'); setActiveIndex(0); setFlipped(false); }}
          style={{
            minHeight: 36,
            padding: '0 12px',
            borderRadius: 999,
            border: `1px solid ${subjectFilter === 'ALL' ? 'var(--accent)' : 'var(--border)'}`,
            background: subjectFilter === 'ALL' ? 'var(--accent)' : 'var(--bg-surface)',
            color: subjectFilter === 'ALL' ? '#FFFFFF' : 'var(--text-secondary)',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          All ({cards.length})
        </button>
        {Object.values(SUBJECTS).map((sub) => {
          const count = cards.filter((c) => c.subjectId === sub.id).length;
          if (count === 0) return null;
          const active = subjectFilter === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => { setSubjectFilter(sub.id); setActiveIndex(0); setFlipped(false); }}
              style={{
                minHeight: 36,
                padding: '0 12px',
                borderRadius: 999,
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                background: active ? 'var(--accent)' : 'var(--bg-surface)',
                color: active ? '#FFFFFF' : 'var(--text-secondary)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {sub.shortName} ({count})
            </button>
          );
        })}
      </div>

      {/* Interactive Flip Card */}
      {current ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            style={{
              width: '100%',
              minHeight: 196,
              padding: 20,
              borderRadius: 20,
              border: `1.5px solid ${flipped ? 'var(--accent)' : 'var(--border-strong)'}`,
              background: flipped ? 'var(--accent-light)' : 'var(--bg-surface)',
              color: 'var(--text-primary)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: 10,
              cursor: 'pointer',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent)' }}>
              {flipped ? 'Answer' : 'Question'} · {SUBJECTS[current.subjectId as keyof typeof SUBJECTS]?.shortName || current.subjectId}
            </span>
            <span className="font-display" style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.4 }}>
              {flipped ? current.back : current.front}
            </span>
            <span style={{ fontSize: 11.5, color: 'var(--text-tertiary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <RotateCw size={12} /> Tap to flip
            </span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            <button
              type="button"
              onClick={() => handleRate(false)}
              style={{
                minHeight: 44,
                borderRadius: 12,
                border: '1px solid rgba(245,158,11,0.4)',
                background: 'rgba(245,158,11,0.12)',
                color: '#B45309',
                fontWeight: 700,
                fontSize: 13,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <AlertCircle size={15} /> Needs Review
            </button>
            <button
              type="button"
              onClick={() => handleRate(true)}
              style={{
                minHeight: 44,
                borderRadius: 12,
                border: 'none',
                background: '#10B981',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: 13,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <Check size={15} /> Got It
            </button>
          </div>
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '26px 16px' }}>
          <div style={{ fontSize: 14.5, fontWeight: 700 }}>No flashcards yet</div>
          <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 4 }}>
            Create revision cards manually or generate a deck from your study notes with AI.
          </p>
        </div>
      )}

      {/* Saved Cards List */}
      {filtered.length > 0 && (
        <div className="settings-group">
          {filtered.map((card, i) => (
            <div
              key={card.id}
              className="settings-row"
              onClick={() => { setActiveIndex(i); setFlipped(false); }}
              style={{ justifyContent: 'space-between' }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {card.front}
                </div>
                <div style={{ fontSize: 11, color: card.mastery > 0 ? '#10B981' : 'var(--text-tertiary)' }}>
                  {SUBJECTS[card.subjectId as keyof typeof SUBJECTS]?.shortName || card.subjectId} · {card.mastery > 0 ? `Mastered (${card.mastery})` : 'Learning'}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteFlashcard(card.id);
                }}
                aria-label="Delete flashcard"
                style={{ width: 34, height: 34, border: 'none', background: 'transparent', color: '#EF4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Card Modal */}
      {addOpen && (
        <div className="modal-overlay" onClick={() => setAddOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 className="font-display" style={{ fontSize: 16.5, fontWeight: 700 }}>New Flashcard</h2>
              <button type="button" onClick={() => setAddOpen(false)} aria-label="Close modal" style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 6 }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <select className="input" value={newSubject} onChange={(e) => setNewSubject(e.target.value)}>
                {Object.values(SUBJECTS).map((s) => (
                  <option key={s.id} value={s.id}>{s.shortName}</option>
                ))}
              </select>
              <textarea className="input" rows={2} placeholder="Front (Question / Concept)" value={front} onChange={(e) => setFront(e.target.value)} />
              <textarea className="input" rows={3} placeholder="Back (Answer / Definition)" value={back} onChange={(e) => setBack(e.target.value)} />
              <button
                type="button"
                onClick={handleAdd}
                disabled={!front.trim() || !back.trim()}
                style={{
                  minHeight: 44,
                  borderRadius: 12,
                  border: 'none',
                  background: !front.trim() || !back.trim() ? 'var(--bg-elevated)' : 'var(--accent)',
                  color: !front.trim() || !back.trim() ? 'var(--text-tertiary)' : '#FFFFFF',
                  fontWeight: 700,
                  cursor: !front.trim() || !back.trim() ? 'not-allowed' : 'pointer',
                }}
              >
                Save Card
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Generate Modal */}
      {aiOpen && (
        <div className="modal-overlay" onClick={() => setAiOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 className="font-display" style={{ fontSize: 16.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={16} color="var(--accent)" /> Generate Flashcards
              </h2>
              <button type="button" onClick={() => setAiOpen(false)} aria-label="Close generator" style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 6 }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <select className="input" value={aiSubject} onChange={(e) => setAiSubject(e.target.value)}>
                {Object.values(SUBJECTS).map((s) => (
                  <option key={s.id} value={s.id}>{s.shortName}</option>
                ))}
              </select>
              <textarea
                className="input"
                rows={4}
                placeholder="Paste topic notes or key terms to convert into flashcards…"
                value={aiNotes}
                onChange={(e) => setAiNotes(e.target.value)}
              />
              <button
                type="button"
                onClick={handleAIGenerate}
                disabled={aiLoading || !aiNotes.trim()}
                style={{
                  minHeight: 44,
                  borderRadius: 12,
                  border: 'none',
                  background: aiLoading || !aiNotes.trim() ? 'var(--bg-elevated)' : 'var(--accent)',
                  color: aiLoading || !aiNotes.trim() ? 'var(--text-tertiary)' : '#FFFFFF',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: aiLoading || !aiNotes.trim() ? 'not-allowed' : 'pointer',
                }}
              >
                {aiLoading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                {aiLoading ? 'Generating…' : 'Generate Deck'}
              </button>
              {aiError && <p style={{ fontSize: 12.5, color: '#EF4444' }}>{aiError}</p>}
              {aiNeedsKey && (
                <Link href="/profile/ai" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)' }}>
                  Configure AI Key in Profile →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
