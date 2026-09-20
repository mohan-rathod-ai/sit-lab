'use client';
/**
 * LiveUpdateToast — Animated notification banner for realtime timetable updates.
 * Appears from the bottom, auto-dismisses after 5 seconds.
 */
import { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';

interface Props {
  message: string | null;
  onDismiss?: () => void;
}

export default function LiveUpdateToast({ message, onDismiss }: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (message) {
      setVisible(true);
    } else {
      setVisible(false);
    }
  }, [message]);

  if (!message) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 'calc(var(--nav-height) + 16px)',
        left: '50%',
        transform: `translateX(-50%) translateY(${visible ? '0' : '80px'})`,
        transition: 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
        zIndex: 9999,
        maxWidth: 340,
        width: 'calc(100vw - 40px)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '12px 16px',
          background: 'var(--accent)',
          borderRadius: 'var(--radius-pill)',
          color: 'white',
          boxShadow: '0 8px 24px rgba(var(--accent-rgb), 0.4)',
          backdropFilter: 'blur(10px)',
        }}
      >
        {/* Pulsing dot */}
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{
            width: 10, height: 10, borderRadius: '50%',
            background: 'rgba(255,255,255,0.9)',
            animation: 'pulse 1.2s ease-in-out infinite',
          }} />
        </div>
        <Bell size={15} style={{ flexShrink: 0 }} />
        <span style={{ flex: 1, fontSize: 13, fontWeight: 700 }}>{message}</span>
        <button
          onClick={() => { setVisible(false); onDismiss?.(); }}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'white', padding: 2, display: 'flex' }}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
