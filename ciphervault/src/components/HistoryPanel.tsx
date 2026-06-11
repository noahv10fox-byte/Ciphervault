import { useTheme } from '../lib/theme-context';

interface HistoryEntry {
  id: string; ts: string; operation: string;
  inputPreview: string; outputPreview: string; input: string; output: string;
}

interface Props {
  history: HistoryEntry[];
  onReplay: (entry: HistoryEntry) => void;
  onClear: () => void;
}

export default function HistoryPanel({ history, onReplay, onClear }: Props) {
  const { mode } = useTheme();
  const isDark = mode === 'dark';

  return (
    <div className="w-72 flex-shrink-0 rounded-lg flex flex-col overflow-hidden"
      style={{ backgroundColor: isDark ? '#050505' : '#fff', border: `1px solid ${isDark ? '#1f1f1f' : '#e5e5e5'}` }}>
      <div className="px-3 py-2 flex justify-between items-center" style={{ borderBottom: `1px solid ${isDark ? '#1f1f1f' : '#e5e5e5'}` }}>
        <span className={`text-[10px] font-mono font-bold ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>🕓 HISTORY ({history.length})</span>
        {history.length > 0 && <button onClick={onClear} className="text-[9px] font-mono text-gray-600 hover:text-gray-400">clear</button>}
      </div>
      <div className="flex-1 overflow-auto">
        {history.length === 0 ? (
          <div className={`text-[10px] font-mono text-center py-8 px-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
            Operations will appear here.<br />
            <span className={isDark ? 'text-gray-700' : 'text-gray-300'}>Ctrl+Enter to process</span>
          </div>
        ) : history.map(entry => (
          <button key={entry.id} onClick={() => onReplay(entry)}
            className="w-full text-left px-3 py-2 transition-colors group"
            style={{ borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'}` }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = ''}
          >
            <div className="flex justify-between items-center">
              <span className="text-[9px] font-mono font-bold" style={{ color: 'var(--accent)' }}>{entry.operation}</span>
              <span className={`text-[8px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>{entry.ts}</span>
            </div>
            <div className={`text-[8px] font-mono truncate mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{entry.inputPreview}</div>
            <div className={`text-[8px] font-mono truncate ${isDark ? 'text-green-600/70' : 'text-green-600/50'}`}>→ {entry.outputPreview}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
