import { BottomNav } from '@/components/layout/BottomNav';
import { FloatingAIBot } from '@/components/layout/FloatingAIBot';
import { AlarmOverlay } from '@/components/alarm/AlarmOverlay';
import { SleepModeOverlay } from '@/components/sleep/SleepModeOverlay';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-layout">
      <main style={{ flex: 1, overflowY: 'auto' }}>
        {children}
      </main>
      <BottomNav />
      <FloatingAIBot />
      <AlarmOverlay />
      <SleepModeOverlay />
    </div>
  );
}
