import type { Metadata, Viewport } from 'next';
import 'katex/dist/katex.min.css';
import './globals.css';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { AppProvider } from '@/lib/app-context';
import { APKInstallBanner } from '@/components/layout/APKInstallBanner';
import ServiceWorkerRegister from '@/components/layout/ServiceWorkerRegister';
import OfflineStatusBar from '@/components/layout/OfflineStatusBar';

export const metadata: Metadata = {
  title: 'SIT Lab — Buddy AI | Your Intelligent Campus Companion',
  description:
    'SIT Lab by Team Gorkodi: your intelligent campus companion featuring Buddy AI, smart timetable, attendance tracker, exams, notes, and study planning.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SIT Lab',
  },
  keywords: ['SIT Lab', 'Buddy AI', 'Team Gorkodi', 'student planner', 'timetable', 'attendance'],
};

export const viewport: Viewport = {
  themeColor: '#1D5CE5',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>
        <AppProvider>
          <ThemeProvider>
            <OfflineStatusBar />
            {children}
            <APKInstallBanner />
            <ServiceWorkerRegister />
          </ThemeProvider>
        </AppProvider>
      </body>
    </html>
  );
}
