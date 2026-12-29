'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Database } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { APP_VERSION } from '@/lib/store';

export default function WelcomePage() {
  const { data, resumeSession } = useApp();
  const router = useRouter();
  const firstName = data.settings.name?.split(' ')[0];

  const handleContinue = () => {
    resumeSession();
    router.push('/home');
  };

  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        paddingBottom: 'calc(24px + env(safe-area-inset-bottom))',
      }}
    >
      <div
        className="settings-card-padded animate-fade-in"
        style={{
          width: '100%',
          maxWidth: 420,
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 16,
        }}
      >
        <div
          style={{
            width: 112,
            height: 112,
            borderRadius: 28,
            background: 'linear-gradient(145deg, #2B6FF7 0%, #1D5CE5 68%, #1341B3 100%)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            overflow: 'hidden',
            boxShadow: '0 10px 24px rgba(29, 92, 229, 0.24)',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/characters/hero.webp"
            alt="SIT Lab Mascot"
            draggable={false}
            style={{ width: 98, height: 98, objectFit: 'contain' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 className="font-display" style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.15 }}>
            SIT Lab
          </h1>
          <p style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', margin: 0 }}>
            Buddy AI · Your Intelligent Campus Companion
          </p>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5, maxWidth: 320 }}>
            {firstName
              ? `You are signed out locally. Your notes, timetable, and tasks for ${firstName} remain safely on this device.`
              : 'Your compact student workspace with Buddy AI, timetable, attendance, notes, and exams.'}
          </p>
        </div>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
          <button type="button" onClick={handleContinue} className="settings-btn-primary">
            <span>{firstName ? 'Continue to Workspace' : 'Get Started'}</span>
            <ArrowRight size={17} />
          </button>

          <Link href="/profile/data" prefetch={false} className="settings-btn-secondary" style={{ width: '100%' }}>
            <Database size={16} />
            <span>Manage or Restore Backup</span>
          </Link>
        </div>

        <span className="tabular-nums font-mono-num" style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
          Version {APP_VERSION} · by Team Gorkodi · Independent student app
        </span>
      </div>
    </main>
  );
}
