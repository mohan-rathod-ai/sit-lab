'use client';
import { useEffect, useState } from 'react';
import { Moon } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { getNextClass } from '@/lib/time-utils';

export function SleepModeOverlay() {
  const { data, isLoaded } = useApp();
  const [isActive, setIsActive] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [showDisableConfirm, setShowDisableConfirm] = useState(false);
  const [disableCountdown, setDisableCountdown] = useState(5);

  // Derive settings safely (never destructure before hooks)
  const sleepModeEnabled = data?.settings?.sleepModeEnabled ?? false;
  const sleepTime = data?.settings?.sleepTime ?? '23:00';
  const wakeTime = data?.settings?.wakeTime ?? '06:00';

  useEffect(() => {
    if (!isLoaded || !sleepModeEnabled) return;

    const checkSleep = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const nowStr = `${hh}:${mm}`;
      setCurrentTime(nowStr);
      const sleepOn = isInSleepWindow(nowStr, sleepTime, wakeTime);
      setIsActive(sleepOn);
    };

    checkSleep();
    const interval = setInterval(checkSleep, 30000);
    return () => clearInterval(interval);
  }, [isLoaded, sleepModeEnabled, sleepTime, wakeTime]);

  const handleDisableRequest = () => {
    setShowDisableConfirm(true);
    let countdown = 5;
    const cd = setInterval(() => {
      countdown--;
      setDisableCountdown(countdown);
      if (countdown <= 0) {
        clearInterval(cd);
        setIsActive(false);
        setShowDisableConfirm(false);
        setDisableCountdown(5);
      }
    }, 1000);
  };

  const nextClass = (isLoaded && data?.timetable?.length) ? getNextClass(data.timetable) : null;

  if (!isLoaded || !isActive) return null;

  const [clockH, clockM] = (currentTime || '00:00').split(':');

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
        background: '#000000',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
      }}
    >
      {/* Stars effect */}
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        {Array.from({ length: 30 }).map((_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              width: Math.random() * 3 + 1,
              height: Math.random() * 3 + 1,
              borderRadius: '50%',
              background: 'white',
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              opacity: Math.random() * 0.7 + 0.1,
              animation: `twinkle ${2 + Math.random() * 3}s ease-in-out infinite`,
              animationDelay: `${Math.random() * 3}s`,
            }}
          />
        ))}
      </div>

      {/* Moon icon */}
      <div style={{
        width: 80, height: 80, borderRadius: '50%',
        background: 'rgba(255,255,255,0.05)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        marginBottom: 24, boxShadow: '0 0 60px rgba(100,150,255,0.15)',
      }}>
        <Moon size={40} color="rgba(150,180,255,0.8)" />
      </div>

      {/* Clock */}
      <div style={{
        fontSize: 64, fontWeight: 900, color: 'rgba(255,255,255,0.9)',
        letterSpacing: '-0.04em', lineHeight: 1, fontVariantNumeric: 'tabular-nums',
      }}>
        {clockH}:{clockM}
      </div>

      <div style={{ fontSize: 16, color: 'rgba(255,255,255,0.3)', marginTop: 12, marginBottom: 40, fontWeight: 500 }}>
        Sleep Mode Active
      </div>

      {/* Message */}
      <div style={{
        background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: 16, padding: '20px 28px', textAlign: 'center', marginBottom: 32, maxWidth: 320,
      }}>
        <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', lineHeight: 1.6 }}>
          😴 Good night, {data?.settings?.name?.split(' ')[0] || 'Mohan'}!<br />
          Rest well to perform your best tomorrow.
        </div>
        {nextClass && (
          <div style={{ marginTop: 12, fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>
            Next class: <span style={{ color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>{nextClass.subjectId}</span> at {nextClass.startTime}
          </div>
        )}
        <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>
          Wake time: {wakeTime}
        </div>
      </div>

      {/* Disable button */}
      {!showDisableConfirm ? (
        <button
          onClick={handleDisableRequest}
          style={{
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 12, padding: '12px 28px',
            color: 'rgba(255,255,255,0.3)', fontSize: 13, cursor: 'pointer', fontWeight: 500,
          }}
        >
          Temporarily Disable
        </button>
      ) : (
        <div style={{ textAlign: 'center' }}>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, marginBottom: 8 }}>
            Disabling in <span style={{ color: '#F59E0B', fontWeight: 700 }}>{disableCountdown}s</span>...
          </div>
          <button
            onClick={() => { setShowDisableConfirm(false); setDisableCountdown(5); }}
            style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '8px 20px', color: '#EF4444', fontSize: 12, cursor: 'pointer' }}
          >
            Cancel
          </button>
        </div>
      )}

      <style>{`
        @keyframes twinkle {
          0%, 100% { opacity: 0.1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.3); }
        }
      `}</style>
    </div>
  );
}

function isInSleepWindow(now: string, sleepTime: string, wakeTime: string): boolean {
  if (sleepTime > wakeTime) {
    return now >= sleepTime || now < wakeTime;
  }
  return now >= sleepTime && now < wakeTime;
}
