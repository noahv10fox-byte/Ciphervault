import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';

export type AccentColor = 'red' | 'green' | 'blue' | 'purple' | 'cyan' | 'amber';

export interface ThemeState {
  mode: 'dark' | 'light';
  accent: AccentColor;
  neonGlow: boolean;
  neonIntensity: number;
  neonBorderPulse: boolean;
  neonCorners: boolean;
  particlesEnabled: boolean;
  scanlines: boolean;
}

interface ThemeContextType extends ThemeState {
  toggleMode: () => void;
  setAccent: (a: AccentColor) => void;
  toggleNeonGlow: () => void;
  setNeonIntensity: (n: number) => void;
  toggleNeonBorderPulse: () => void;
  toggleNeonCorners: () => void;
  toggleParticles: () => void;
  toggleScanlines: () => void;
}

const ACCENT_MAP: Record<AccentColor, { main: string; glow: string; rgb: string }> = {
  red:    { main: '#ef4444', glow: '#f87171', rgb: '239,68,68' },
  green:  { main: '#22c55e', glow: '#4ade80', rgb: '34,197,94' },
  blue:   { main: '#3b82f6', glow: '#60a5fa', rgb: '59,130,246' },
  purple: { main: '#a855f7', glow: '#c084fc', rgb: '168,85,247' },
  cyan:   { main: '#06b6d4', glow: '#22d3ee', rgb: '6,182,212' },
  amber:  { main: '#f59e0b', glow: '#fbbf24', rgb: '245,158,11' },
};

const ThemeContext = createContext<ThemeContextType | null>(null);
const STORAGE_KEY = 'ciphervault-theme';

function load(): ThemeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    mode: 'dark', accent: 'cyan',
    neonGlow: true, neonIntensity: 60, neonBorderPulse: true,
    neonCorners: true, particlesEnabled: true, scanlines: false,
  };
}

function save(s: ThemeState) { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); }

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ThemeState>(load);

  useEffect(() => { save(state); }, [state]);

  const apply = useCallback(() => {
    const c = ACCENT_MAP[state.accent];
    const root = document.documentElement;
    root.classList.toggle('light', state.mode === 'light');
    root.classList.toggle('dark', state.mode === 'dark');
    root.style.setProperty('--accent', c.main);
    root.style.setProperty('--accent-glow', c.glow);
    root.style.setProperty('--accent-rgb', c.rgb);
    root.style.setProperty('--neon-intensity', (state.neonIntensity / 100).toString());
  }, [state]);

  useEffect(() => { apply(); }, [apply]);

  return (
    <ThemeContext.Provider value={{
      ...state,
      toggleMode: () => setState(s => ({ ...s, mode: s.mode === 'dark' ? 'light' : 'dark' })),
      setAccent: (a) => setState(s => ({ ...s, accent: a })),
      toggleNeonGlow: () => setState(s => ({ ...s, neonGlow: !s.neonGlow })),
      setNeonIntensity: (n) => setState(s => ({ ...s, neonIntensity: n })),
      toggleNeonBorderPulse: () => setState(s => ({ ...s, neonBorderPulse: !s.neonBorderPulse })),
      toggleNeonCorners: () => setState(s => ({ ...s, neonCorners: !s.neonCorners })),
      toggleParticles: () => setState(s => ({ ...s, particlesEnabled: !s.particlesEnabled })),
      toggleScanlines: () => setState(s => ({ ...s, scanlines: !s.scanlines })),
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be inside ThemeProvider');
  return ctx;
}

export function getAccent(accent: AccentColor) { return ACCENT_MAP[accent]; }
