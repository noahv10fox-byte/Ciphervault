import { ThemeProvider, useTheme } from './lib/theme-context';
import ParticleField from './components/ParticleField';
import SettingsPanel from './components/SettingsPanel';
import CipherVault from './components/CipherVault';

function AppInner() {
  const { mode, scanlines } = useTheme();
  const isDark = mode === 'dark';

  return (
    <div className={`min-h-screen ${isDark ? 'bg-[#0a0a0a]' : 'bg-[#f8f8f8]'} ${isDark ? 'text-gray-200' : 'text-gray-800'} flex flex-col relative`}>
      <ParticleField />
      {scanlines && <div className="scanlines-overlay" />}

      <header
        className={`border-b ${isDark ? 'border-[#1f1f1f] bg-[#060606]' : 'border-[#e5e5e5] bg-white'} px-4 py-2 flex items-center justify-between select-none relative`}
        style={{ zIndex: 10 }}
      >
        <div className="flex items-center gap-3">
          <div className="text-lg font-mono font-bold tracking-tight">
            <span style={{ color: 'var(--accent)' }}>Cipher</span>
            <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>Vault</span>
          </div>
          <div className={`text-[10px] font-mono hidden sm:block ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
            Data Transformation Toolkit
          </div>
        </div>
        <div className={`flex items-center gap-4 text-[10px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
          <span>Encode · Decode · Hash · Encrypt · Format</span>
          <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
          <span>client-side only</span>
        </div>
      </header>

      <main className="flex-1 p-3 min-h-0 flex flex-col overflow-hidden relative" style={{ zIndex: 1 }}>
        <CipherVault />
      </main>

      <footer className={`border-t ${isDark ? 'border-[#1f1f1f] bg-[#060606]' : 'border-[#e5e5e5] bg-white'} px-4 py-1.5 flex items-center justify-between text-[10px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'} relative`} style={{ zIndex: 10 }}>
        <div>
          <a href="https://github.com/CiberEspai/ciphervault" target="_blank" rel="noopener noreferrer"
            className="hover:underline transition-colors" style={{ color: 'var(--accent)' }}>
            github.com/CiberEspai/ciphervault
          </a>
          <span className="mx-2">·</span>
          <span>by CiberEspai</span>
        </div>
        <div><span>No telemetry · No backend · 100% client-side</span></div>
      </footer>

      <SettingsPanel />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppInner />
    </ThemeProvider>
  );
}
