'use client';
import { useState, useEffect } from 'react';
import { X, Download, Smartphone, ChevronRight } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function APKInstallBanner() {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [confettiActive, setConfettiActive] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Don't show if already dismissed this session
    try {
      if (window.sessionStorage.getItem('apk-banner-dismissed')) return;
    } catch {
      // Ignore storage access errors
    }

    const ua = navigator.userAgent.toLowerCase();
    const android = /android/.test(ua);
    const ios = /iphone|ipad|ipod/.test(ua);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in window.navigator && (window.navigator as { standalone?: boolean }).standalone === true);

    setIsAndroid(android);
    setIsIOS(ios);
    setIsStandalone(standalone);

    // Don't show if already installed as PWA/standalone
    if (standalone) return;

    // Listen for PWA install prompt (Android Chrome)
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Show after 1.5s delay
    const timer = setTimeout(() => setShow(true), 1500);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      clearTimeout(timer);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShow(false);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('apk-banner-dismissed', '1');
      } catch {
        // Ignore storage access errors
      }
    }
  };

  const handleInstall = async () => {
    if (deferredPrompt) {
      // Native PWA install (Chrome Android)
      setInstalling(true);
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setConfettiActive(true);
        setTimeout(() => {
          setShow(false);
        }, 2000);
      }
      setInstalling(false);
      setDeferredPrompt(null);
    } else {
      // Fallback: download APK directly
      const link = document.createElement('a');
      link.href = '/ClassFlow-AI.apk'; // APK file served from /public
      link.download = 'ClassFlow-AI.apk';
      link.click();
    }
  };

  if (!show || dismissed || isStandalone) return null;

  return (
    <>
      {/* Backdrop blur overlay */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.4)',
          backdropFilter: 'blur(6px)',
          zIndex: 998,
          animation: 'fadeIn 0.3s ease',
        }}
        onClick={handleDismiss}
      />

      {/* Banner */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 999,
          background: 'var(--bg-surface)',
          borderRadius: '28px 28px 0 0',
          padding: '8px 0 0',
          boxShadow: '0 -12px 60px rgba(0,0,0,0.35)',
          animation: 'slideUp 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Drag handle */}
        <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 12 }}>
          <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-strong)' }} />
        </div>

        {/* Dismiss */}
        <button
          onClick={handleDismiss}
          style={{
            position: 'absolute',
            top: 20,
            right: 20,
            background: 'var(--bg-base)',
            border: '1px solid var(--border)',
            borderRadius: '50%',
            width: 32,
            height: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: 'var(--text-tertiary)',
          }}
        >
          <X size={15} />
        </button>

        <div style={{ padding: '4px 24px 32px' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            {/* App icon */}
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                background: 'linear-gradient(145deg, #60A5FA 0%, #1D5CE5 100%)',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                overflow: 'hidden',
                border: '2px solid #FFFFFF',
                boxShadow: '0 8px 20px rgba(29,92,229,0.32)',
                animation: confettiActive ? 'celebrate 0.6s ease' : 'none',
                flexShrink: 0,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/characters/ai-buddy.webp" alt="ClassFlow AI" style={{ width: 60, height: 60, objectFit: 'contain' }} />
            </div>

            <div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                }}
              >
                ClassFlow AI
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 2 }}>
                Your Student OS — Install for best experience
              </div>
              {/* Star rating */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                {'★★★★★'.split('').map((s, i) => (
                  <span key={i} style={{ color: '#F59E0B', fontSize: 12 }}>{s}</span>
                ))}
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginLeft: 2 }}>
                  Free · No ads · Offline-ready
                </span>
              </div>
            </div>
          </div>

          {/* Feature pills */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              marginBottom: 20,
            }}
          >
            {[
              '🤖 AI Assistant',
              '📅 Timetable',
              '✅ Tasks',
              '📊 Attendance',
              '📄 PDF AI',
              '🔔 Class Alerts',
            ].map((f) => (
              <div
                key={f}
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-pill)',
                  background: 'rgba(var(--accent-rgb), 0.1)',
                  border: '1px solid rgba(var(--accent-rgb), 0.2)',
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--accent)',
                }}
              >
                {f}
              </div>
            ))}
          </div>

          {/* Platform-specific message */}
          {isAndroid && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                background: 'rgba(var(--accent-rgb), 0.06)',
                borderRadius: 12,
                marginBottom: 16,
                border: '1px solid rgba(var(--accent-rgb), 0.15)',
              }}
            >
              <Smartphone size={16} color="var(--accent)" />
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', flex: 1 }}>
                {deferredPrompt
                  ? 'Install as an app — works offline, no browser needed'
                  : 'Download the APK and install directly on your Android device'}
              </span>
            </div>
          )}

          {isIOS && (
            <div
              style={{
                padding: '12px 14px',
                background: 'rgba(var(--accent-rgb), 0.06)',
                borderRadius: 12,
                marginBottom: 16,
                border: '1px solid rgba(var(--accent-rgb), 0.15)',
                fontSize: 12,
                color: 'var(--text-secondary)',
                lineHeight: 1.6,
              }}
            >
              📱 <strong>Add to Home Screen:</strong> Tap the <strong>Share</strong> button below, then tap{' '}
              <strong>"Add to Home Screen"</strong> to install ClassFlow AI.
            </div>
          )}

          {/* Install / Download Button */}
          <button
            onClick={handleInstall}
            disabled={installing}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              padding: '16px',
              borderRadius: 'var(--radius-pill)',
              background: installing
                ? 'var(--border)'
                : confettiActive
                ? 'linear-gradient(135deg, #10B981, #059669)'
                : 'linear-gradient(135deg, #7C3AED 0%, #A855F7 60%, #EC4899 100%)',
              border: 'none',
              cursor: installing ? 'wait' : 'pointer',
              color: 'white',
              fontSize: 16,
              fontWeight: 800,
              boxShadow: installing
                ? 'none'
                : '0 8px 32px rgba(124,58,237,0.5)',
              transition: 'all 0.3s cubic-bezier(0.34,1.56,0.64,1)',
              animation: confettiActive ? 'celebrate 0.5s ease' : 'none',
              letterSpacing: '-0.01em',
              marginBottom: 12,
            }}
          >
            {confettiActive ? (
              '✅ Installing... 🎉'
            ) : installing ? (
              'Opening...'
            ) : deferredPrompt ? (
              <>
                <Download size={20} /> Install App — Free
              </>
            ) : (
              <>
                <Download size={20} /> Download APK
              </>
            )}
          </button>

          {/* Secondary: maybe later */}
          <button
            onClick={handleDismiss}
            style={{
              width: '100%',
              padding: '12px',
              background: 'none',
              border: 'none',
              color: 'var(--text-tertiary)',
              fontSize: 13,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}
          >
            Continue in browser <ChevronRight size={14} />
          </button>
        </div>

        {/* Confetti burst */}
        {confettiActive && (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 0,
              overflow: 'visible',
              pointerEvents: 'none',
            }}
          >
            {Array.from({ length: 20 }).map((_, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: `${10 + Math.random() * 80}%`,
                  top: 0,
                  width: 8,
                  height: 8,
                  borderRadius: i % 3 === 0 ? '50%' : 3,
                  background: ['#7C3AED', '#A855F7', '#EC4899', '#F59E0B', '#10B981', '#3B82F6'][i % 6],
                  animation: `confetti-${(i % 5) + 1} ${0.6 + Math.random() * 0.4}s ease-out forwards`,
                  animationDelay: `${Math.random() * 0.3}s`,
                }}
              />
            ))}
          </div>
        )}
      </div>

      <style>{`
        @keyframes celebrate {
          0%   { transform: scale(1) rotate(0deg); }
          20%  { transform: scale(1.3) rotate(-10deg); }
          40%  { transform: scale(1.2) rotate(10deg); }
          60%  { transform: scale(1.25) rotate(-5deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes float-gentle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
      `}</style>
    </>
  );
}
