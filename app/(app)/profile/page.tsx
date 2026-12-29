'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  Palette,
  Bot,
  Bell,
  Moon,
  Timer,
  Database,
  Cloud,
  Shield,
  ShieldCheck,
  UserCog,
  HelpCircle,
  Bug,
  MessageSquare,
  Info,
  Tag,
  ChevronRight,
  Pencil,
  LogOut,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { APP_VERSION } from '@/lib/store';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

function maskUsn(usn: string): string {
  if (!usn || usn.length <= 4) return '••••';
  return `${usn.slice(0, 3)}••••${usn.slice(-3)}`;
}

interface SettingsRowItem {
  href: string;
  label: string;
  subtitle?: string;
  icon: LucideIcon;
  bg: string;
  color: string;
  trailingText?: string;
}

interface SettingsSection {
  title: string;
  items: SettingsRowItem[];
}

const SECTIONS: SettingsSection[] = [
  {
    title: 'Academic',
    items: [
      {
        href: '/profile/personal',
        label: 'Personal Information',
        subtitle: 'Name, USN, date of birth, year',
        icon: User,
        bg: '#DBEAFE',
        color: '#1D5CE5',
      },
      {
        href: '/profile/college',
        label: 'College & Academic Details',
        subtitle: 'Institute, branch, semester, batch',
        icon: GraduationCap,
        bg: '#E0E7FF',
        color: '#4F46E5',
      },
      {
        href: '/profile/subjects',
        label: 'My Subjects',
        subtitle: 'Theory, labs, custom courses, faculty',
        icon: BookOpen,
        bg: '#DCFCE7',
        color: '#059669',
      },
      {
        href: '/profile/attendance',
        label: 'Attendance Settings',
        subtitle: 'Target percentage and low-alert limit',
        icon: CalendarCheck,
        bg: '#CCFBF1',
        color: '#0D9488',
      },
    ],
  },
  {
    title: 'Personalization',
    items: [
      {
        href: '/profile/appearance',
        label: 'Appearance',
        subtitle: 'Theme, accent colors, live preview',
        icon: Palette,
        bg: '#FCE7F3',
        color: '#DB2777',
      },
      {
        href: '/profile/ai',
        label: 'AI Assistant',
        subtitle: 'Server status, model, optional key',
        icon: Bot,
        bg: '#E0F2FE',
        color: '#0284C7',
      },
      {
        href: '/profile/permissions',
        label: 'Buddy AI Permissions',
        subtitle: 'Tool access, memory, action history & undo',
        icon: ShieldCheck,
        bg: '#DBEAFE',
        color: '#1D5CE5',
      },
      {
        href: '/profile/notifications',
        label: 'Notifications',
        subtitle: 'Reminders, permissions, alert tones',
        icon: Bell,
        bg: '#FEF3C7',
        color: '#D97706',
      },
      {
        href: '/profile/sleep',
        label: 'Sleep Mode',
        subtitle: 'Bedtime schedule and quiet hours',
        icon: Moon,
        bg: '#EDE9FE',
        color: '#7C3AED',
      },
      {
        href: '/profile/focus-alarm',
        label: 'Focus Mode and Alarm',
        subtitle: 'Study timer, morning alarm, sound',
        icon: Timer,
        bg: '#FFEDD5',
        color: '#EA580C',
      },
    ],
  },
  {
    title: 'Account & Security',
    items: [
      {
        href: '/profile/data',
        label: 'Data & Backup',
        subtitle: 'Export JSON, restore, device storage',
        icon: Database,
        bg: '#CCFBF1',
        color: '#0D9488',
      },
      {
        href: '/profile/sync',
        label: 'Cloud Synchronization',
        subtitle: 'Connection status and manual sync',
        icon: Cloud,
        bg: '#DBEAFE',
        color: '#2563EB',
      },
      {
        href: '/profile/privacy',
        label: 'Privacy & Security',
        subtitle: 'Mask USN, local-only mode, keys',
        icon: Shield,
        bg: '#FEE2E2',
        color: '#DC2626',
      },
      {
        href: '/profile/account',
        label: 'Account Management',
        subtitle: 'Active profile, role, portal access',
        icon: UserCog,
        bg: '#F1F5F9',
        color: '#475569',
      },
    ],
  },
  {
    title: 'Support',
    items: [
      {
        href: '/profile/help',
        label: 'Help Center',
        subtitle: 'Guides and frequently asked questions',
        icon: HelpCircle,
        bg: '#E0F2FE',
        color: '#0284C7',
      },
      {
        href: '/profile/report',
        label: 'Report a Problem',
        subtitle: 'Log bugs locally or draft an email',
        icon: Bug,
        bg: '#FEE2E2',
        color: '#DC2626',
      },
      {
        href: '/profile/feedback',
        label: 'Feedback',
        subtitle: 'Share ideas and suggestions',
        icon: MessageSquare,
        bg: '#DCFCE7',
        color: '#059669',
      },
      {
        href: '/profile/about',
        label: 'About Application',
        subtitle: 'SIT Lab & Buddy AI by Team Gorkodi',
        icon: Info,
        bg: '#E0E7FF',
        color: '#4F46E5',
      },
      {
        href: '/profile/about',
        label: 'App Version',
        icon: Tag,
        bg: '#F1F5F9',
        color: '#475569',
        trailingText: APP_VERSION,
      },
    ],
  },
];

export default function ProfilePage() {
  const { data, isLoaded, signOutSession } = useApp();
  const router = useRouter();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const s = data.settings;
  const displayUsn = s.privacyHideUsn ? maskUsn(s.usn) : s.usn || 'USN not set';
  const academicLine = [s.department || 'Department not set', s.semester || '']
    .filter(Boolean)
    .join(' · ');

  if (!isLoaded) {
    return (
      <div className="screen profile-screen">
        <div className="skeleton" style={{ height: 108, borderRadius: 18 }} />
        <div className="skeleton" style={{ height: 240, borderRadius: 18 }} />
        <div className="skeleton" style={{ height: 280, borderRadius: 18 }} />
      </div>
    );
  }

  return (
    <div className="screen profile-screen animate-fade-in">
      {/* Compact Profile Header (max height ~140px) */}
      <section className="profile-header-card" aria-label="Student profile overview">
        <div
          style={{
            width: 64,
            height: 64,
            minWidth: 64,
            borderRadius: 16,
            background: '#DBEAFE',
            border: '2px solid rgba(255,255,255,0.92)',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/characters/hero.webp"
            alt="Student mascot avatar"
            draggable={false}
            style={{ width: 58, height: 58, objectFit: 'contain' }}
          />
        </div>

        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(1.1rem, 4vw, 1.28rem)',
              fontWeight: 700,
              lineHeight: 1.2,
              color: '#FFFFFF',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {s.name || 'Student'}
          </h1>
          <div
            className="tabular-nums font-mono-num"
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: '#FDE047',
              lineHeight: 1.3,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {displayUsn}
          </div>
          <div
            style={{
              fontSize: 12,
              color: 'rgba(239, 246, 255, 0.88)',
              lineHeight: 1.35,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {academicLine}
          </div>
        </div>

        <Link
          href="/profile/personal"
          prefetch={false}
          aria-label="Edit profile"
          style={{
            width: 44,
            height: 44,
            minWidth: 44,
            borderRadius: 12,
            background: 'rgba(255, 255, 255, 0.16)',
            border: '1px solid rgba(255, 255, 255, 0.24)',
            color: '#FFFFFF',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            alignSelf: 'flex-start',
            flexShrink: 0,
            textDecoration: 'none',
          }}
        >
          <Pencil size={17} />
        </Link>
      </section>

      {/* Four Grouped Settings Sections */}
      {SECTIONS.map((section) => (
        <section key={section.title} className="profile-section" aria-label={section.title}>
          <h2 className="profile-section-label">{section.title}</h2>
          <div className="settings-card">
            {section.items.map(({ href, label, subtitle, icon: Icon, bg, color, trailingText }) => (
              <Link
                key={`${section.title}-${label}`}
                href={href}
                prefetch={false}
                className="settings-row-v2"
              >
                <span className="settings-row-icon" style={{ background: bg, color }}>
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="settings-row-body">
                  <span className="settings-row-title">{label}</span>
                  {subtitle && <span className="settings-row-desc">{subtitle}</span>}
                </span>
                <span className="settings-row-trailing">
                  {trailingText && (
                    <span
                      className="tabular-nums font-mono-num"
                      style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-tertiary)' }}
                    >
                      {trailingText}
                    </span>
                  )}
                  <ChevronRight size={17} color="var(--text-tertiary)" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {/* Separate Sign Out Action */}
      <div style={{ paddingTop: 4 }}>
        <button
          type="button"
          className="signout-card-btn"
          onClick={() => setConfirmSignOut(true)}
        >
          <LogOut size={18} strokeWidth={2.2} />
          <span>Sign Out</span>
        </button>
      </div>

      <ConfirmModal
        open={confirmSignOut}
        title="Sign out of this session?"
        description="This ends your active local session and returns to the Welcome screen. Your saved notes, tasks, and subjects stay stored on this device so you can resume anytime."
        confirmLabel="Sign Out"
        danger
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => {
          setConfirmSignOut(false);
          signOutSession();
          router.push('/welcome');
        }}
      />
    </div>
  );
}
