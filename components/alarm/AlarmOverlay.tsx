'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useApp } from '@/lib/app-context';

export function AlarmOverlay() {
  const { data, completeTask, isLoaded } = useApp();
  const [isVisible, setIsVisible] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const alarmTriggeredRef = useRef(false);

  // Safe settings access — derive before any conditional
  const alarmEnabled    = data?.settings?.alarmEnabled ?? false;
  const alarmTime       = data?.settings?.alarmTime ?? '06:30';
  const alarmSoundB64   = data?.settings?.sounds?.alarmSoundBase64;
  const morningTasks    = data?.tasks?.filter(t => t.isMorningTask && t.status === 'pending') ?? [];
  const allMorningDone  = morningTasks.length === 0;
  const firstName       = data?.settings?.name?.split(' ')[0] ?? 'Mohan';

  const stopAlarm = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsVisible(false);
    alarmTriggeredRef.current = false;
  }, []);

  const playAlarm = useCallback(() => {
    if (alarmSoundB64) {
      const audio = new Audio(alarmSoundB64);
      audio.loop = true;
      audioRef.current = audio;
      audio.play().catch(() => {});
    } else {
      try {
        const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        const playBeep = () => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.type = 'sine';
          osc.frequency.value = 880;
          gain.gain.setValueAtTime(0.5, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.5);
        };
        const beepInterval = setInterval(playBeep, 1200);
        (audioRef as unknown as { beepInterval: ReturnType<typeof setInterval> }).beepInterval = beepInterval;
      } catch {}
    }
  }, [alarmSoundB64]);

  useEffect(() => {
    if (!isLoaded || !alarmEnabled || !alarmTime) return;

    const checkAlarm = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const nowStr = `${hh}:${mm}`;
      setCurrentTime(nowStr);

      if (nowStr === alarmTime && !alarmTriggeredRef.current) {
        alarmTriggeredRef.current = true;
        setIsVisible(true);
        playAlarm();
      }
    };

    checkAlarm();
    const interval = setInterval(checkAlarm, 10000);
    return () => clearInterval(interval);
  }, [isLoaded, alarmEnabled, alarmTime, playAlarm]);

  // Keep this AFTER all hooks
  if (!isLoaded || !isVisible) return null;

  const alarmHour = parseInt(alarmTime.split(':')[0]);
  const greeting = alarmHour < 12 ? 'Good Morning' : 'Hello';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'linear-gradient(135deg, #0A0812 0%, #1A0A2E 50%, #0A0812 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        overflow: 'auto',
      }}
    >
      {/* Animated rings */}
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        {[1, 2, 3].map(i => (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: '50%', left: '50%',
              transform: 'translate(-50%, -50%)',
              width: `${i * 200}px`, height: `${i * 200}px`,
              borderRadius: '50%',
              border: `1px solid rgba(124,58,237,${0.3 / i})`,
              animation: `pulse-ring ${1.5 + i * 0.5}s ease-out infinite`,
            }}
          />
        ))}
      </div>

      {/* Clock */}
      <div style={{ fontSize: 72, fontWeight: 900, color: 'white', letterSpacing: '-0.04em', textAlign: 'center', lineHeight: 1 }}>
        {currentTime || alarmTime}
      </div>
      <div style={{ fontSize: 20, color: 'rgba(255,255,255,0.6)', marginTop: 8, marginBottom: 48, fontWeight: 600 }}>
        {greeting}, {firstName}! ⏰
      </div>

      {/* Morning tasks */}
      <div style={{
        width: '100%', maxWidth: 400,
        background: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 20, padding: 24, marginBottom: 32,
        backdropFilter: 'blur(20px)',
      }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 16 }}>
          ✅ Complete to dismiss alarm
        </div>

        {morningTasks.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#22C55E', fontSize: 16, fontWeight: 700, padding: '12px 0' }}>
            🎉 All morning tasks done!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {morningTasks.map(task => (
              <button
                key={task.id}
                onClick={() => completeTask(task.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '14px 16px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 12, cursor: 'pointer', color: 'white',
                  textAlign: 'left', transition: 'all 0.2s ease',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(124,58,237,0.3)'; e.currentTarget.style.borderColor = 'rgba(124,58,237,0.5)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'; }}
              >
                <div style={{ width: 28, height: 28, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>
                  ○
                </div>
                <span style={{ fontSize: 15, fontWeight: 600 }}>{task.title}</span>
                {task.estimatedMinutes && (
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: 'rgba(255,255,255,0.4)', flexShrink: 0 }}>~{task.estimatedMinutes}m</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Dismiss button */}
      <button
        onClick={allMorningDone ? stopAlarm : undefined}
        disabled={!allMorningDone}
        style={{
          width: '100%', maxWidth: 400, padding: '18px 0', borderRadius: 16, border: 'none',
          background: allMorningDone ? 'linear-gradient(135deg, #7C3AED, #A855F7)' : 'rgba(255,255,255,0.1)',
          color: allMorningDone ? 'white' : 'rgba(255,255,255,0.3)',
          fontSize: 17, fontWeight: 700,
          cursor: allMorningDone ? 'pointer' : 'not-allowed',
          transition: 'all 0.3s ease',
          boxShadow: allMorningDone ? '0 8px 32px rgba(124,58,237,0.4)' : 'none',
        }}
      >
        {allMorningDone ? '🚀 Start Your Day!' : `Complete ${morningTasks.length} task${morningTasks.length > 1 ? 's' : ''} to dismiss`}
      </button>

      <style>{`
        @keyframes pulse-ring {
          0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0.8; }
          100% { transform: translate(-50%, -50%) scale(1.4); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
