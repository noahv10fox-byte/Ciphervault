import { useState, useRef, useEffect } from 'react';
import { useTheme, type AccentColor } from '../lib/theme-context';

const ACCENTS: { id: AccentColor; label: string; color: string }[] = [
  { id: 'red', label: 'Crimson', color: '#ef4444' },
  { id: 'green', label: 'Emerald', color: '#22c55e' },
  { id: 'blue', label: 'Ocean', color: '#3b82f6' },
  { id: 'purple', label: 'Violet', color: '#a855f7' },
  { id: 'cyan', label: 'Cyan', color: '#06b6d4' },
  { id: 'amber', label: 'Amber', color: '#f59e0b' },
];

export default function SettingsPanel() {
  const [open, setOpen] = useState(false);
  const ctx = useTheme();
  const { mode, accent, neonGlow, neonIntensity, neonBorderPulse, neonCorners, particlesEnabled, scanlines } = ctx;
  const panelRef = useRef<HTMLDivElement>(null);
  const isDark = mode === 'dark';

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as HTMLElement)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={panelRef} className="relative z-50">
      <button onClick={() => setOpen(!open)}
        className="fixed bottom-4 right-4 w-12 h-12 rounded-full border-2 flex items-center justify-center text-xl transition-all duration-300 hover:scale-110 z-50"
        style={{
          backgroundColor: isDark ? 'rgba(10,10,10,0.95)' : 'rgba(255,255,255,0.95)',
          borderColor: 'var(--accent)',
          color: 'var(--accent)',
          boxShadow: neonGlow ? `0 0 ${10 + neonIntensity/5}px var(--accent-glow)` : 'none',
        }}
      >⚙</button>

      {open && (
        <div
          className="fixed bottom-16 right-4 w-72 max-h-[75vh] overflow-y-auto rounded-xl border p-4 shadow-2xl backdrop-blur-xl z-50 transition-all duration-200"
          style={{
            backgroundColor: isDark ? 'rgba(10,10,10,0.97)' : 'rgba(255,255,255,0.97)',
            borderColor: isDark ? '#333' : '#ddd',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono font-bold tracking-wider" style={{ color: 'var(--accent)' }}>SETTINGS</span>
            <button onClick={() => setOpen(false)} className="text-xs text-gray-500 hover:text-gray-300">✕</button>
          </div>

          {/* Theme mode */}
          <Section title="Theme">
            <button onClick={ctx.toggleMode}
              className="w-full px-3 py-2 rounded-lg border text-[10px] font-mono flex items-center justify-between"
              style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#ddd' : '#333' }}>
              {isDark ? '🌙 Dark' : '☀️ Light'} <span className="text-[8px] opacity-50">click to toggle</span>
            </button>
          </Section>

          {/* Accent color */}
          <Section title="Accent Color">
            <div className="grid grid-cols-3 gap-1.5">
              {ACCENTS.map(a => (
                <button key={a.id} onClick={() => ctx.setAccent(a.id)}
                  className="px-2 py-2 rounded-lg border text-[8px] font-mono transition-all flex flex-col items-center gap-1"
                  style={{
                    backgroundColor: accent === a.id ? `rgba(${hexToRgbStr(a.color)},0.1)` : 'transparent',
                    borderColor: accent === a.id ? a.color : isDark ? '#2a2a2a' : '#ddd',
                    color: accent === a.id ? a.color : isDark ? '#666' : '#999',
                  }}>
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: a.color, boxShadow: accent === a.id ? `0 0 8px ${a.color}` : 'none' }} />
                  {a.label}
                </button>
              ))}
            </div>
          </Section>

          {/* Neon glow master toggle */}
          <Section title="Neon Effects">
            <Toggle label="Neon Glow" on={neonGlow} onChange={ctx.toggleNeonGlow} isDark={isDark} />
            {neonGlow && (
              <div className="mt-2 space-y-2">
                <Slider label="Intensity" value={neonIntensity} onChange={ctx.setNeonIntensity} />
                <Toggle label="Border Pulse" on={neonBorderPulse} onChange={ctx.toggleNeonBorderPulse} isDark={isDark} />
                <Toggle label="Corner Dots" on={neonCorners} onChange={ctx.toggleNeonCorners} isDark={isDark} />
              </div>
            )}
          </Section>

          {/* Other effects */}
          <Section title="Visual Effects">
            <Toggle label="Particles" on={particlesEnabled} onChange={ctx.toggleParticles} isDark={isDark} />
            <Toggle label="Scanlines" on={scanlines} onChange={ctx.toggleScanlines} isDark={isDark} />
          </Section>

          {/* Status */}
          <div className="mt-3 pt-3 flex items-center gap-2 text-[8px] font-mono text-gray-500" style={{ borderTop: `1px solid ${isDark ? '#222' : '#eee'}` }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: neonGlow ? 'var(--accent)' : '#555', boxShadow: neonGlow ? '0 0 4px var(--accent-glow)' : 'none' }} />
            <span>{isDark ? 'Dark' : 'Light'} · {accent} · {neonGlow ? `Neon ${neonIntensity}%` : 'Neon off'}{particlesEnabled ? ' · FX' : ''}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-[9px] font-mono text-gray-500 mb-1.5 uppercase tracking-wide">{title}</div>
      {children}
    </div>
  );
}

function Toggle({ label, on, onChange, isDark }: { label: string; on: boolean; onChange: () => void; isDark: boolean }) {
  return (
    <div onClick={onChange} className="flex items-center justify-between cursor-pointer px-1 py-0.5 rounded hover:bg-white/5 transition-colors">
      <span className="text-[10px] font-mono" style={{ color: isDark ? '#aaa' : '#555' }}>{label}</span>
      <div className={`w-8 h-5 rounded-full relative transition-colors flex items-center ${on ? 'opacity-100' : 'opacity-50'}`}
        style={{ backgroundColor: on ? 'var(--accent)' : '#555' }}>
        <div className={`absolute w-3.5 h-3.5 rounded-full bg-white transition-transform shadow ${on ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </div>
    </div>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <div className="flex justify-between text-[9px] font-mono mb-0.5">
        <span className="text-gray-500">{label}</span>
        <span style={{ color: 'var(--accent)' }}>{value}%</span>
      </div>
      <input type="range" min={5} max={100} value={value}
        onChange={e => onChange(parseInt(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
        style={{ background: `linear-gradient(90deg, var(--accent)11, var(--accent))`, accentColor: 'var(--accent)' }} />
    </div>
  );
}

function hexToRgbStr(hex: string): string {
  const m = hex.match(/^#([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) return '6,182,212';
  return `${parseInt(m[1],16)},${parseInt(m[2],16)},${parseInt(m[3],16)}`;
}
