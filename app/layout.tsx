import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { AppProvider } from '@/lib/app-context';
import { APKInstallBanner } from '@/components/layout/APKInstallBanner';
import ServiceWorkerRegister from '@/components/layout/ServiceWorkerRegister';
import OfflineStatusBar from '@/components/layout/OfflineStatusBar';

export const metadata: Metadata = {
  title: 'ClassFlow AI — Your Student OS',
  description: 'Smart student planner with AI-powered timetable, class reminders, task management, and study planning for college students.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'ClassFlow AI',
  },
  keywords: ['student planner', 'timetable', 'class reminder', 'study planner', 'college app'],
};

export const viewport: Viewport = {
  themeColor: '#7C3AED',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Inter font loaded via CSS @import in globals.css — avoids next/font/google Turbopack build issues */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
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
