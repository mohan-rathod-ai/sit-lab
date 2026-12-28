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

    // Map hex to accent name
    const accentMap: Record<string, string> = {
      '#1D5CE5': 'blue',
      '#2563EB': 'blue',
      '#1677FF': 'blue',
      '#0DA352': 'emerald',
      '#059669': 'green',
      '#7C3AED': 'purple',
      '#EA580C': 'orange',
      '#DB2777': 'pink',
      '#0EA5E9': 'sky',
    };
    const accentName = accentMap[accentColor] ?? 'blue';
    root.setAttribute('data-accent', accentName);

    // Sync hex & rgb custom property for dynamic glow/tint styles
    root.style.setProperty('--accent', accentColor);
    const hex = accentColor.replace('#', '');
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        root.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
      }
    }
  }, [data.settings, isLoaded]);

  // Listen for system theme changes
  useEffect(() => {
    if (!isLoaded || data.settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      document.documentElement.setAttribute('data-theme', mq.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [isLoaded, data.settings.theme]);

  return <>{children}</>;
}
