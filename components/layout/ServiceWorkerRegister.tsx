'use client';
/**
 * ClassFlow AI — Service Worker Registration & Update Handler
 *
 * - Registers /sw.js on app load
 * - Detects new SW updates and prompts user to reload
 * - Listens for FLUSH_SYNC_QUEUE messages from SW (background sync)
 * - Registers background sync tag when coming back online
 */

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export default function ServiceWorkerRegister() {
  const [showUpdateBanner, setShowUpdateBanner] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let registration: ServiceWorkerRegistration | null = null;

    const register = async () => {
      try {
        registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none', // Always fetch fresh SW from network
        });

        // Check for a waiting (new) service worker on initial load
        if (registration.waiting) {
          setWaitingWorker(registration.waiting);
          setShowUpdateBanner(true);
        }

        // Watch for new SW installing
        registration.addEventListener('updatefound', () => {
          const newWorker = registration!.installing;
          if (!newWorker) return;

          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New SW is waiting — prompt the user to reload
              setWaitingWorker(newWorker);
              setShowUpdateBanner(true);
            }
          });
        });

        // Check for updates every 5 minutes
        const updateInterval = setInterval(() => {
          registration!.update().catch(() => {});
        }, 5 * 60 * 1000);

        return () => clearInterval(updateInterval);
      } catch (err) {
        console.warn('[SW] Registration failed:', err);
      }
    };

    // Listen for FLUSH_SYNC_QUEUE message from service worker
    const handleMessage = async (event: MessageEvent) => {
      if (event.data?.type === 'FLUSH_SYNC_QUEUE') {
        try {
          const { getPendingSync, removeSyncItem } = await import('@/lib/offline-db');
          const { supabase } = await import('@/lib/supabase');
          const pending = await getPendingSync();

          for (const item of pending) {
            try {
              if (item.action === 'INSERT') {
                await supabase.from(item.table).insert(item.payload);
              } else if (item.action === 'UPDATE') {
                const { id, ...rest } = item.payload;
                await supabase.from(item.table).update(rest).eq('id', id);
              } else if (item.action === 'DELETE') {
                await supabase.from(item.table).delete().eq('id', item.payload.id);
              }
              await removeSyncItem(item.id);
            } catch {
              // Leave in queue for next retry
            }
          }
        } catch {
          // import failed — ignore
        }
      }
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);

    // When coming back online, request a background sync
    const handleOnline = () => {
      if ('serviceWorker' in navigator && 'SyncManager' in window) {
        navigator.serviceWorker.ready
          .then((reg) => {
            // @ts-expect-error - Background Sync API
            return reg.sync.register('timetable-sync');
          })
          .catch(() => {});
      }
    };
    window.addEventListener('online', handleOnline);

    // Register after window load to not block rendering
    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }

    return () => {
      navigator.serviceWorker.removeEventListener('message', handleMessage);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Tell the waiting SW to skip waiting and take over
  const applyUpdate = () => {
    if (waitingWorker) {
      waitingWorker.postMessage('SKIP_WAITING');
      waitingWorker.addEventListener('statechange', () => {
        if (waitingWorker.state === 'activated') {
          window.location.reload();
        }
      });
    }
    setShowUpdateBanner(false);
  };

  if (!showUpdateBanner) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: 'calc(var(--nav-height, 64px) + 16px)',
      left: 16,
      right: 16,
      zIndex: 9999,
      background: 'linear-gradient(135deg, #7C3AED, #4F46E5)',
      color: '#fff',
      borderRadius: 16,
      padding: '14px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      boxShadow: '0 8px 32px rgba(124,58,237,0.4)',
      animation: 'slideUp 0.4s cubic-bezier(0.34,1.56,0.64,1)',
    }}>
      <RefreshCw size={20} style={{ flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>App update ready!</div>
        <div style={{ fontSize: 12, opacity: 0.85 }}>Tap to get the latest version</div>
      </div>
      <button
        onClick={applyUpdate}
        style={{
          background: 'rgba(255,255,255,0.2)',
          border: '1px solid rgba(255,255,255,0.3)',
          borderRadius: 10,
          color: '#fff',
          padding: '8px 16px',
          fontWeight: 700,
          fontSize: 13,
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        Update
      </button>
      <button
        onClick={() => setShowUpdateBanner(false)}
        style={{
          background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)',
          cursor: 'pointer', padding: 4, flexShrink: 0, lineHeight: 1,
        }}
      >
        ✕
      </button>
    </div>
  );
}
