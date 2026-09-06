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
      '#7C3AED': 'purple',
      '#2563EB': 'blue',
      '#059669': 'green',
      '#EA580C': 'orange',
      '#DB2777': 'pink',
    };
    const accentName = accentMap[accentColor] ?? 'purple';
    root.setAttribute('data-accent', accentName);

    // Set CSS custom property for dynamic colors
    root.style.setProperty('--accent', accentColor);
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
