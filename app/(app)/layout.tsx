import { BottomNav } from '@/components/layout/BottomNav';
import { FloatingAIBot } from '@/components/layout/FloatingAIBot';
import { AlarmOverlay } from '@/components/alarm/AlarmOverlay';
import { SleepModeOverlay } from '@/components/sleep/SleepModeOverlay';
import NotificationManager from '@/components/notifications/NotificationManager';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-layout">
      <main style={{ flex: 1, overflowY: 'auto' }}>
        {children}
      </main>
      <NotificationManager />
      <BottomNav />
      <FloatingAIBot />
      <AlarmOverlay />
      <SleepModeOverlay />
    </div>
  );
}
