import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  toBase64, fromBase64, toHex, fromHex,
  toUrlEncode, fromUrlEncode, toBinary, fromBinary, toROT13,
  toBase32, fromBase32, toBase85, fromBase85,
  hashData, type HashOutputFormat,
  aesEncrypt, aesDecrypt, xorEncrypt, xorDecrypt, AES_ITERATIONS,
} from '../lib/crypto-ops';
import { useTheme } from '../lib/theme-context';
import NeonTextarea from './NeonTextarea';
import ToolsPanel from './ToolsPanel';
import HistoryPanel from './HistoryPanel';

type OpCategory = 'encode' | 'decode' | 'hash' | 'encrypt' | 'decrypt';

interface Operation {
  id: string; label: string; category: OpCategory;
  needsKey?: boolean; needsOutputFormat?: boolean;
  fn: (input: string, key?: string, fmt?: string) => Promise<string> | string;
}

interface HistoryEntry {
  id: string; ts: string; operation: string;
  inputPreview: string; outputPreview: string; input: string; output: string;
}

const OPERATIONS: Operation[] = [
  { id: 'b64enc', label: 'Base64 Encode', category: 'encode', fn: (i) => toBase64(i) },
  { id: 'b64url_enc', label: 'Base64 URL Encode', category: 'encode', fn: (i) => toBase64(i, true) },
  { id: 'hexenc', label: 'Hex Encode', category: 'encode', fn: (i) => toHex(i) },
  { id: 'urlenc', label: 'URL Encode', category: 'encode', fn: (i) => toUrlEncode(i) },
  { id: 'binenc', label: 'Binary Encode', category: 'encode', fn: (i) => toBinary(i) },
  { id: 'rot13enc', label: 'ROT13', category: 'encode', fn: (i) => toROT13(i) },
  { id: 'b32enc', label: 'Base32 Encode', category: 'encode', fn: (i) => toBase32(i) },
  { id: 'b85enc', label: 'Base85 Encode', category: 'encode', fn: (i) => toBase85(i) },
  { id: 'b64dec', label: 'Base64 Decode', category: 'decode', fn: (i) => fromBase64(i) },
  { id: 'b64url_dec', label: 'Base64 URL Decode', category: 'decode', fn: (i) => fromBase64(i, true) },
  { id: 'hexdec', label: 'Hex Decode', category: 'decode', fn: (i) => fromHex(i) },
  { id: 'urldec', label: 'URL Decode', category: 'decode', fn: (i) => fromUrlEncode(i) },
  { id: 'bindec', label: 'Binary Decode', category: 'decode', fn: (i) => fromBinary(i) },
  { id: 'rot13dec', label: 'ROT13 Decode', category: 'decode', fn: (i) => toROT13(i) },
  { id: 'b32dec', label: 'Base32 Decode', category: 'decode', fn: (i) => fromBase32(i) },
  { id: 'b85dec', label: 'Base85 Decode', category: 'decode', fn: (i) => fromBase85(i) },
  { id: 'md5', label: 'MD5', category: 'hash', needsOutputFormat: true, fn: (i, _, fmt) => hashData(i, 'MD5', fmt as HashOutputFormat || 'hex-lower') },
  { id: 'sha1', label: 'SHA-1', category: 'hash', needsOutputFormat: true, fn: (i, _, fmt) => hashData(i, 'SHA-1', fmt as HashOutputFormat || 'hex-lower') },
  { id: 'sha256', label: 'SHA-256', category: 'hash', needsOutputFormat: true, fn: (i, _, fmt) => hashData(i, 'SHA-256', fmt as HashOutputFormat || 'hex-lower') },
  { id: 'sha512', label: 'SHA-512', category: 'hash', needsOutputFormat: true, fn: (i, _, fmt) => hashData(i, 'SHA-512', fmt as HashOutputFormat || 'hex-lower') },
  { id: 'aesenc', label: 'AES-256-GCM Encrypt', category: 'encrypt', needsKey: true, fn: (i, key) => aesEncrypt(i, key!) },
  { id: 'xorenc', label: 'XOR Encrypt', category: 'encrypt', needsKey: true, fn: (i, key) => xorEncrypt(i, key!) },
  { id: 'aesdec', label: 'AES-256-GCM Decrypt', category: 'decrypt', needsKey: true, fn: (i, key) => aesDecrypt(i, key!) },
  { id: 'xordec', label: 'XOR Decrypt', category: 'decrypt', needsKey: true, fn: (i, key) => xorDecrypt(i, key!) },
];

export default function CipherVault() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [key, setKey] = useState('');
  const [hashFmt, setHashFmt] = useState<HashOutputFormat>('hex-lower');
  const [selectedOp, setSelectedOp] = useState('b64enc');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const [showKeyWarning, setShowKeyWarning] = useState(false);
  const { mode } = useTheme();
  const isDark = mode === 'dark';
  const currentOp = OPERATIONS.find(o => o.id === selectedOp)!;

  const handleProcess = useCallback(async () => {
    if (input.length === 0) { setError('No input data'); return; }
    setError(''); setLoading(true);
    try {
      if (currentOp.needsKey && !key) { setShowKeyWarning(true); setLoading(false); return; }
      setShowKeyWarning(false);
      const result = await currentOp.fn(input, key, hashFmt);
      setOutput(result);
      setHistory(prev => [{
        id: Math.random().toString(36).slice(2, 10),
        ts: new Date().toLocaleTimeString(),
        operation: currentOp.label,
        inputPreview: input.slice(0, 80) + (input.length > 80 ? '…' : ''),
        outputPreview: result.slice(0, 80) + (result.length > 80 ? '…' : ''),
        input, output: result,
      }, ...prev.slice(0, 49)]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Operation failed'); }
    finally { setLoading(false); }
  }, [input, key, hashFmt, currentOp]);

  const handleCopy = useCallback(async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  }, [output]);

  const handleClear = useCallback(() => { setInput(''); setOutput(''); setError(''); setKey(''); }, []);
  const handleSwap = useCallback(() => { setInput(output); setOutput(''); setError(''); }, [output]);
  const handleHistoryReplay = useCallback((entry: HistoryEntry) => { setInput(entry.input); setOutput(entry.output); }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); handleProcess(); }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') { e.preventDefault(); handleCopy(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [handleProcess, handleCopy]);

  const categorized = useMemo(() => {
    const cats: Record<OpCategory, Operation[]> = { encode: [], decode: [], hash: [], encrypt: [], decrypt: [] };
    OPERATIONS.forEach(op => cats[op.category].push(op));
    return cats;
  }, []);

  const btnBase = isDark ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-gray-100 border-gray-300 text-gray-600';
  const btnHover = isDark ? 'hover:border-gray-500' : 'hover:border-gray-400';

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Operation selector */}
      <div className="flex flex-wrap gap-2">
        {(['encode', 'decode', 'hash', 'encrypt', 'decrypt'] as OpCategory[]).map(cat => (
          <div key={cat} className="flex items-center gap-1">
            <span className={`text-[10px] font-mono uppercase w-12 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>{cat}</span>
            {categorized[cat].map(op => (
              <button key={op.id} onClick={() => setSelectedOp(op.id)}
                className={`px-2.5 py-1 text-[10px] font-mono rounded border transition-colors whitespace-nowrap ${selectedOp === op.id ? '' : btnBase + ' ' + btnHover}`}
                style={selectedOp === op.id ? { backgroundColor: `rgba(var(--accent-rgb),0.1)`, borderColor: 'var(--accent)', color: 'var(--accent)' } : {}}
              >{op.label.replace(' Encode', '').replace(' Decode', '').replace(' Encrypt', '').replace(' Decrypt', '')}</button>
            ))}
          </div>
        ))}
      </div>

      {/* Key / format row */}
      <div className="flex gap-3 items-center">
        {currentOp.needsKey && (
          <div className="flex items-center gap-2 flex-1">
            <span className={`text-[10px] font-mono w-8 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Key:</span>
            <input type="text"
              className={`flex-1 ${isDark ? 'bg-[#050505]' : 'bg-white'} border rounded px-3 py-1.5 text-xs font-mono placeholder-gray-600 outline-none`}
              style={{ borderColor: showKeyWarning ? '#ef4444' : isDark ? '#333' : '#ddd', color: isDark ? '#fbbf24' : '#b45309' }}
              placeholder={currentOp.id.startsWith('aes') ? `Password (PBKDF2-SHA256, ${AES_ITERATIONS.toLocaleString()} rounds)…` : 'XOR key…'}
              value={key} onChange={e => { setKey(e.target.value); setShowKeyWarning(false); }} />
            {showKeyWarning && <span className="text-[10px] text-red-400 font-mono">Required</span>}
          </div>
        )}
        {currentOp.needsOutputFormat && (
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Format:</span>
            {(['hex-lower', 'hex-upper', 'base64'] as HashOutputFormat[]).map(fmt => (
              <button key={fmt} onClick={() => setHashFmt(fmt)}
                className={`px-2 py-1 text-[10px] font-mono rounded border transition-colors ${hashFmt === fmt ? '' : btnBase + ' ' + btnHover}`}
                style={hashFmt === fmt ? { backgroundColor: 'rgba(59,130,246,0.1)', borderColor: 'rgba(59,130,246,0.5)', color: '#60a5fa' } : {}}
              >{fmt}</button>
            ))}
          </div>
        )}
      </div>

      {/* IO panels */}
      <div className="flex-1 min-h-0 flex gap-3">
        {/* Input */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-1.5">
            <span className={`text-[10px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>INPUT</span>
            <span className={`text-[10px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>{input.length} chars</span>
          </div>
          <NeonTextarea
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Paste data here…"
            className="flex-1 w-full"
            style={{ backgroundColor: isDark ? '#050505' : '#fff', color: isDark ? '#e5e5e5' : '#333' }}
          />
        </div>

        {/* Actions */}
        <div className="flex flex-col items-center justify-center gap-2 flex-shrink-0">
          <button onClick={handleProcess} disabled={loading || !input.trim()}
            className="px-4 py-2 rounded-lg text-xs font-mono disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
            style={{ backgroundColor: `rgba(var(--accent-rgb),0.1)`, borderColor: 'var(--accent)', color: 'var(--accent)', borderWidth: 1 }}
          >{loading ? <><span className="animate-spin">⟳</span> Processing…</> : <>▶ Process <kbd className="text-[9px] opacity-50 bg-black/20 px-1 rounded ml-1">⌘↵</kbd></>}</button>
          {output && <>
            <button onClick={handleSwap} className={`px-3 py-1 border rounded text-xs font-mono ${btnBase} ${btnHover}`}>⇄ Swap</button>
            <button onClick={handleCopy}
              className={`px-3 py-1 border rounded text-xs font-mono ${copied ? '' : btnBase + ' ' + btnHover}`}
              style={copied ? { backgroundColor: 'rgba(34,197,94,0.1)', borderColor: 'rgba(34,197,94,0.5)', color: '#4ade80' } : {}}
            >{copied ? '✓ Copied!' : '📋 Copy'}</button>
            <button onClick={handleClear} className={`px-3 py-1 border rounded text-xs font-mono ${btnBase} ${btnHover}`}>🗑 Clear</button>
          </>}
        </div>

        {/* Output */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-1.5">
            <span className={`text-[10px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
              OUTPUT — <span style={{ color: 'var(--accent)' }}>{currentOp.label}</span>
            </span>
            <span className={`text-[10px] font-mono ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>{output.length} chars</span>
          </div>
          <NeonTextarea
            value={output}
            readOnly
            placeholder="Output will appear here…"
            className="flex-1 w-full"
            style={{ backgroundColor: isDark ? '#050505' : '#fff', color: isDark ? '#4ade80' : '#16a34a' }}
          />
          {error && (
            <div className="mt-1 text-[10px] font-mono text-red-400 rounded px-2 py-1" style={{ backgroundColor: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.2)' }}>
              ✖ {error}
            </div>
          )}
        </div>
      </div>

      {/* Lower panel */}
      <div className="flex gap-3 h-64 flex-shrink-0">
        <ToolsPanel input={input} output={output} setOutput={setOutput} />
        <HistoryPanel history={history} onReplay={handleHistoryReplay} onClear={() => setHistory([])} />
      </div>
    </div>
  );
}
