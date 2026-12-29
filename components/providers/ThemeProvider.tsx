'use client';
import { useEffect } from 'react';
import { useApp } from '@/lib/app-context';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { data, isLoaded } = useApp();

  useEffect(() => {
    if (!isLoaded) return;
    const { theme, accentColor } = data.settings;

    const root = document.documentElement;

    // Resolve 'system' theme
    let resolved = theme;
    if (theme === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    root.setAttribute('data-theme', resolved);

    // Map hex to accent name (unified across Appearance picker and CSS tokens)
    const accentMap: Record<string, string> = {
      '#1D5CE5': 'blue',
      '#2563EB': 'blue',
      '#1677FF': 'blue',
      '#0DA352': 'emerald',
      '#059669': 'green',
      '#6366F1': 'purple',
      '#7C3AED': 'purple',
      '#EA580C': 'orange',
      '#DB2777': 'pink',
      '#0284C7': 'sky',
      '#0EA5E9': 'sky',
    };
    const accentColorHex = accentColor || '#1D5CE5';
    const accentName = accentMap[accentColorHex] ?? 'blue';
    root.setAttribute('data-accent', accentName);

    // Sync hex & rgb custom property for dynamic glow/tint styles
    root.style.setProperty('--accent', accentColorHex);
    const hex = accentColorHex.replace('#', '');
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        root.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
        const isDark = resolved === 'dark' || resolved === 'amoled';
        root.style.setProperty('--accent-light', `rgba(${r}, ${g}, ${b}, ${isDark ? 0.18 : 0.12})`);
      }
    }
  }, [data.settings, isLoaded]);

  // Listen for system theme changes
  useEffect(() => {
    if (!isLoaded || data.settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const next = mq.matches ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      const hex = (data.settings.accentColor || '#1D5CE5').replace('#', '');
      if (hex.length === 6) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
          document.documentElement.style.setProperty(
            '--accent-light',
            `rgba(${r}, ${g}, ${b}, ${next === 'dark' ? 0.18 : 0.12})`
          );
        }
      }
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [isLoaded, data.settings.theme, data.settings.accentColor]);

  return <>{children}</>;
}
