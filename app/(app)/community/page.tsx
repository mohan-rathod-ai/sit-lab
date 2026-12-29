'use client';

import Link from 'next/link';
import { Megaphone, MessageSquare, CloudOff, Cloud, Users, CalendarDays } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { CompactHeader } from '@/components/ui/CompactHeader';

export default function CommunityPage() {
  const supabaseReady = isSupabaseConfigured();

  return (
    <div className="screen screen-narrow" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CompactHeader
        eyebrow="Campus Hub"
        title="Announcements & Groups"
        subtitle={supabaseReady ? 'Connected to backend' : 'Requires Supabase configuration'}
        backHref="/home"
      />

      {/* Honest Backend Status Card */}
      <div className="card" style={{ padding: 16, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {supabaseReady ? (
          <Cloud size={20} color="#10B981" style={{ flexShrink: 0, marginTop: 2 }} />
        ) : (
          <CloudOff size={20} color="#F59E0B" style={{ flexShrink: 0, marginTop: 2 }} />
        )}
        <div>
          <h2 className="font-display" style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
            {supabaseReady ? 'Backend connected — no active channels yet' : 'Live backend not configured'}
          </h2>
          <p style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {supabaseReady
              ? 'Campus announcements and verified student group chats are not yet seeded with active tables on this Supabase project.'
              : 'Real-time campus announcements and verified student group chats require Supabase environment keys (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY) plus server-enforced access policies. No simulated or fake messages are shown.'}
          </p>
        </div>
      </div>

      {/* Clear feature breakdown cards */}
      <div className="card" style={{ padding: 15, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span className="settings-icon-box" style={{ background: '#FEF3C7', color: '#D97706' }}>
          <Megaphone size={18} />
        </span>
        <div>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>Campus Announcements</h3>
          <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 2, lineHeight: 1.45 }}>
            Unavailable until connected to a verified department feed. Use the Exam Calendar to track dates locally right now.
          </p>
        </div>
      </div>

      <div className="card" style={{ padding: 15, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span className="settings-icon-box" style={{ background: '#DBEAFE', color: '#1D5CE5' }}>
          <MessageSquare size={18} />
        </span>
        <div>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>Verified Student Group Chats</h3>
          <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 2, lineHeight: 1.45 }}>
            Requires authenticated student accounts and server-side moderation policies before chat rooms can be enabled.
          </p>
        </div>
      </div>

      {/* Working Local Alternatives */}
      <div className="settings-group">
        <Link href="/faculty" prefetch={false} className="settings-row">
          <span className="settings-icon-box" style={{ background: '#E0F2FE', color: '#0284C7' }}>
            <Users size={18} />
          </span>
          <span>
            <span style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>Faculty Directory</span>
            <span style={{ display: 'block', fontSize: 12, color: 'var(--text-tertiary)' }}>
              Works offline from official timetable records
            </span>
          </span>
        </Link>
        <Link href="/calendar" prefetch={false} className="settings-row">
          <span className="settings-icon-box" style={{ background: '#FCE7F3', color: '#DB2777' }}>
            <CalendarDays size={18} />
          </span>
          <span>
            <span style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>Exam &amp; Academic Calendar</span>
            <span style={{ display: 'block', fontSize: 12, color: 'var(--text-tertiary)' }}>
              Track CIE, SEE, and assignment deadlines locally
            </span>
          </span>
        </Link>
      </div>
    </div>
  );
}
