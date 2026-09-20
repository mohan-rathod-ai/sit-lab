'use client';
/**
 * ClassFlow AI — Offline Status Bar
 *
 * A persistent, animated banner that appears at the top of the app
 * whenever the device loses internet connectivity.
 * Automatically hides when the connection is restored.
 */

import { useState, useEffect } from 'react';
import { WifiOff, Wifi, CloudOff } from 'lucide-react';

export default function OfflineStatusBar() {
  const [isOnline, setIsOnline] = useState(true);
  const [wasOffline, setWasOffline] = useState(false);
  const [showReconnected, setShowReconnected] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsOnline(navigator.onLine);

    const handleOffline = () => {
      setIsOnline(false);
      setWasOffline(true);
      setShowReconnected(false);
    };

    const handleOnline = () => {
      setIsOnline(true);
      if (wasOffline) {
        setShowReconnected(true);
        // Hide "reconnected" message after 3 seconds
        setTimeout(() => {
          setShowReconnected(false);
          setWasOffline(false);
        }, 3000);
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [wasOffline]);

  // Don't render on server
  if (!mounted) return null;
  // Online and not showing reconnected message — show nothing
  if (isOnline && !showReconnected) return null;

  if (showReconnected) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 10000,
          background: 'linear-gradient(90deg, #059669, #10B981)',
          color: '#fff',
          height: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: 0.3,
          animation: 'slideDown 0.4s cubic-bezier(0.34,1.56,0.64,1)',
          boxShadow: '0 4px 20px rgba(5,150,105,0.4)',
        }}
      >
        <Wifi size={16} />
        You are back online — syncing data…
      </div>
    );
  }

  // Offline bar
  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10000,
        background: 'linear-gradient(90deg, #1a1a2e, #16213e)',
        borderBottom: '1px solid rgba(239,68,68,0.3)',
        color: '#F9FAFB',
        height: 42,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        fontSize: 13,
        fontWeight: 600,
        animation: 'slideDown 0.3s ease-out',
        boxShadow: '0 4px 20px rgba(239,68,68,0.2)',
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 26,
        height: 26,
        borderRadius: '50%',
        background: 'rgba(239,68,68,0.15)',
        border: '1px solid rgba(239,68,68,0.3)',
        flexShrink: 0,
      }}>
        <WifiOff size={13} style={{ color: '#EF4444' }} />
      </div>
      <span>
        No internet connection
        <span style={{ opacity: 0.6, fontWeight: 400, marginLeft: 6 }}>
          — using cached data
        </span>
      </span>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        marginLeft: 8,
        opacity: 0.7,
      }}>
        <CloudOff size={12} style={{ color: '#9CA3AF' }} />
        <span style={{ fontSize: 11, color: '#9CA3AF' }}>Offline Mode</span>
      </div>
    </div>
  );
}
