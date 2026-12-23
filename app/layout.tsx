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
  themeColor: '#0DA352',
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
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap"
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
