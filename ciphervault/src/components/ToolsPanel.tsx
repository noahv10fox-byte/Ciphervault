import { useState, useCallback } from 'react';
import { useTheme } from '../lib/theme-context';
import {
  hmacData, crc32, adler32, toBase58, fromBase58,
  toMorse, fromMorse, toQuotedPrintable, fromQuotedPrintable,
  generateUUIDs, loremIpsum,
  toUpperCase, toLowerCase, toTitleCase, toSnakeCase, toCamelCase, toKebabCase, toPascalCase, reverseString,
  hexToRgb, rgbToHex, hexToHsl,
  charFrequency, shannonEntropy, entropyAnalysis, simpleDiff, sqlFormat,
} from '../lib/advanced-tools';

type ToolTab = 'crypto' | 'case' | 'color' | 'generate' | 'entropy' | 'diff' | 'sql' | 'misc';

interface Props { input: string; output: string; setOutput: (v: string) => void; }

export default function ToolsPanel({ input, output, setOutput }: Props) {
  const { mode } = useTheme();
  const isDark = mode === 'dark';
  const [tab, setTab] = useState<ToolTab>('crypto');
  const [hmacKey, setHmacKey] = useState('');
  const [hmacAlgo, setHmacAlgo] = useState<'SHA-256' | 'SHA-512'>('SHA-256');
  const [loremParas, setLoremParas] = useState(3);
  const [loremWords, setLoremWords] = useState(40);
  const [uuidCount, setUuidCount] = useState(5);
  const [colorInput, setColorInput] = useState('#ff0044');
  const [diffInput, setDiffInput] = useState('');
  const [sqlInput, setSqlInput] = useState('');
  const data = output || input;

  const doAction = useCallback(async (fn: () => Promise<string> | string) => {
    try { setOutput(await fn()); }
    catch (e) { setOutput(e instanceof Error ? e.message : 'Error'); }
  }, [setOutput]);

  const tabs: { id: ToolTab; label: string }[] = [
    { id: 'crypto', label: 'Crypto' }, { id: 'case', label: 'Case' },
    { id: 'color', label: 'Color' }, { id: 'generate', label: 'Generate' },
    { id: 'entropy', label: 'Entropy' }, { id: 'diff', label: 'Diff' },
    { id: 'sql', label: 'SQL' }, { id: 'misc', label: 'Misc' },
  ];

  return (
    <div className="flex-1 rounded-lg flex flex-col overflow-hidden"
      style={{ backgroundColor: isDark ? '#050505' : '#fff', border: `1px solid ${isDark ? '#1f1f1f' : '#e5e5e5'}` }}>
      <div className="flex overflow-x-auto" style={{ borderBottom: `1px solid ${isDark ? '#1f1f1f' : '#e5e5e5'}` }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className="px-3 py-1.5 text-[10px] font-mono whitespace-nowrap border-b-2 -mb-[1px]"
            style={{
              color: tab === t.id ? 'var(--accent)' : isDark ? '#666' : '#999',
              borderBottomColor: tab === t.id ? 'var(--accent)' : 'transparent',
            }}
          >{t.label}</button>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-2 space-y-2">
        {/* CRYPTO */}
        {tab === 'crypto' && <>
          <div className="text-[9px] font-mono text-gray-500 uppercase mb-1">HMAC</div>
          <div className="flex gap-1">
            <input className="flex-1 bg-transparent border rounded px-2 py-1 text-[9px] font-mono outline-none"
              style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#fbbf24' : '#b45309' }}
              placeholder="HMAC key" value={hmacKey} onChange={e => setHmacKey(e.target.value)} />
            <select value={hmacAlgo} onChange={e => setHmacAlgo(e.target.value as typeof hmacAlgo)}
              className="bg-transparent border rounded px-2 py-1 text-[9px] font-mono outline-none"
              style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#93c5fd' : '#2563eb' }}>
              <option value="SHA-256">SHA-256</option><option value="SHA-512">SHA-512</option>
            </select>
            <button onClick={() => doAction(() => hmacData(data, hmacKey, hmacAlgo))}
              className="px-2 py-1 text-[9px] font-mono border rounded" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>HMAC</button>
          </div>
          <Btn label="CRC32" onClick={() => doAction(() => crc32(data))} isDark={isDark} />
          <Btn label="Adler32" onClick={() => doAction(() => adler32(data))} isDark={isDark} />
          <Btn label="Base58 Encode" onClick={() => doAction(() => toBase58(data))} isDark={isDark} />
          <Btn label="Base58 Decode" onClick={() => doAction(() => fromBase58(data))} isDark={isDark} />
          <Btn label="Quoted-Printable Encode" onClick={() => doAction(() => toQuotedPrintable(data))} isDark={isDark} />
          <Btn label="Quoted-Printable Decode" onClick={() => doAction(() => fromQuotedPrintable(data))} isDark={isDark} />
        </>}

        {/* CASE */}
        {tab === 'case' && <>
          <Btn label="UPPERCASE" onClick={() => doAction(() => toUpperCase(data))} isDark={isDark} />
          <Btn label="lowercase" onClick={() => doAction(() => toLowerCase(data))} isDark={isDark} />
          <Btn label="Title Case" onClick={() => doAction(() => toTitleCase(data))} isDark={isDark} />
          <Btn label="snake_case" onClick={() => doAction(() => toSnakeCase(data))} isDark={isDark} />
          <Btn label="camelCase" onClick={() => doAction(() => toCamelCase(data))} isDark={isDark} />
          <Btn label="kebab-case" onClick={() => doAction(() => toKebabCase(data))} isDark={isDark} />
          <Btn label="PascalCase" onClick={() => doAction(() => toPascalCase(data))} isDark={isDark} />
          <Btn label="Reverse String" onClick={() => doAction(() => reverseString(data))} isDark={isDark} />
        </>}

        {/* COLOR */}
        {tab === 'color' && <>
          <div className="flex gap-1 items-center">
            <input className="flex-1 bg-transparent border rounded px-2 py-1 text-[9px] font-mono outline-none"
              style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#fbbf24' : '#b45309' }}
              placeholder="#ff0044 / rgb(255,0,68)" value={colorInput} onChange={e => setColorInput(e.target.value)} />
            <div className="w-6 h-6 rounded border" style={{ backgroundColor: colorInput, borderColor: isDark ? '#333' : '#ddd' }} />
          </div>
          <div className="flex flex-wrap gap-1 mt-1">
            <Btn label="HEX→RGB" onClick={() => doAction(() => hexToRgb(colorInput))} isDark={isDark} />
            <Btn label="RGB→HEX" onClick={() => doAction(() => rgbToHex(colorInput))} isDark={isDark} />
            <Btn label="HEX→HSL" onClick={() => doAction(() => hexToHsl(colorInput))} isDark={isDark} />
          </div>
        </>}

        {/* GENERATE */}
        {tab === 'generate' && <>
          <div className="text-[9px] font-mono text-gray-500 uppercase mb-1">UUID v4</div>
          <div className="flex gap-1 items-center">
            <input type="number" min={1} max={100} value={uuidCount} onChange={e => setUuidCount(parseInt(e.target.value) || 1)}
              className="w-14 bg-transparent border rounded px-2 py-1 text-[9px] font-mono outline-none"
              style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#93c5fd' : '#2563eb' }} />
            <button onClick={() => setOutput(generateUUIDs(uuidCount))}
              className="px-2 py-1 text-[9px] font-mono border rounded" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>Generate</button>
          </div>
          <div className="text-[9px] font-mono text-gray-500 uppercase mb-1 mt-2">Lorem Ipsum</div>
          <div className="flex gap-1 items-center">
            <input type="number" min={1} max={20} value={loremParas} onChange={e => setLoremParas(parseInt(e.target.value) || 1)}
              className="w-14 bg-transparent border rounded px-2 py-1 text-[9px] font-mono outline-none"
              style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#93c5fd' : '#2563eb' }} placeholder="paras" />
            <input type="number" min={5} max={200} value={loremWords} onChange={e => setLoremWords(parseInt(e.target.value) || 5)}
              className="w-14 bg-transparent border rounded px-2 py-1 text-[9px] font-mono outline-none"
              style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#4ade80' : '#16a34a' }} placeholder="words" />
            <button onClick={() => setOutput(loremIpsum(loremParas, loremWords))}
              className="px-2 py-1 text-[9px] font-mono border rounded" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>Generate</button>
          </div>
        </>}

        {/* ENTROPY */}
        {tab === 'entropy' && <>
          <Btn label="Full Analysis" onClick={() => doAction(() => entropyAnalysis(data))} isDark={isDark} highlight />
          <Btn label="Char Frequency" onClick={() => doAction(() => {
            const freq = charFrequency(data);
            return freq.slice(0, 30).map(f => {
              const c = f.char === '\n' ? '\\n' : f.char === '\t' ? '\\t' : f.char === ' ' ? 'SPC' : f.char;
              return `${c.padEnd(6)} ${f.count.toString().padStart(6)} ${'█'.repeat(Math.round(f.pct))} ${f.pct.toFixed(1)}%`;
            }).join('\n');
          })} isDark={isDark} />
          <Btn label="Shannon Entropy" onClick={() => doAction(() => shannonEntropy(data).toFixed(4) + ' bits/char')} isDark={isDark} />
        </>}

        {/* DIFF */}
        {tab === 'diff' && <>
          <textarea className="w-full h-20 bg-transparent border rounded p-2 text-[9px] font-mono resize-none outline-none mb-1"
            style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#fbbf24' : '#b45309' }}
            placeholder="Right side text to diff against INPUT..."
            value={diffInput} onChange={e => setDiffInput(e.target.value)} />
          <Btn label="Run Diff (input vs right)" onClick={() => doAction(() => simpleDiff(data, diffInput))} isDark={isDark} highlight />
          <div className="text-[8px] font-mono text-gray-600 mt-1">
            <span style={{ color: '#ef4444' }}>— removed</span> · <span style={{ color: '#22c55e' }}>+ added</span>
          </div>
        </>}

        {/* SQL */}
        {tab === 'sql' && <>
          <textarea className="w-full h-20 bg-transparent border rounded p-2 text-[9px] font-mono resize-none outline-none mb-1"
            style={{ borderColor: isDark ? '#333' : '#ddd', color: isDark ? '#93c5fd' : '#2563eb' }}
            placeholder="SELECT * FROM users WHERE id=1 ORDER BY created_at DESC"
            value={sqlInput} onChange={e => setSqlInput(e.target.value)} />
          <Btn label="Format SQL" onClick={() => doAction(() => sqlFormat(sqlInput || data))} isDark={isDark} highlight />
        </>}

        {/* MISC */}
        {tab === 'misc' && <>
          <Btn label="Morse Encode" onClick={() => doAction(() => toMorse(data))} isDark={isDark} />
          <Btn label="Morse Decode" onClick={() => doAction(() => fromMorse(data))} isDark={isDark} />
          <Btn label="Text to Binary (raw bits)" onClick={() => doAction(() =>
            Array.from(new TextEncoder().encode(data)).map(b => b.toString(2).padStart(8, '0')).join('')
          )} isDark={isDark} />
          <Btn label="Strip Non-Printable" onClick={() => doAction(() => data.replace(/[^\x20-\x7E\n\t\r]/g, ''))} isDark={isDark} />
          <Btn label="Word Count" onClick={() => doAction(() => {
            const words = data.trim().split(/\s+/).filter(Boolean);
            const lines = data.split('\n');
            return `Words: ${words.length} | Lines: ${lines.length} | Chars: ${data.length} | Bytes: ${new TextEncoder().encode(data).length}`;
          })} isDark={isDark} />
          <Btn label="ROT13" onClick={() => doAction(() => data.replace(/[a-zA-Z]/g, c => String.fromCharCode(c.charCodeAt(0) + (c.toLowerCase() < 'n' ? 13 : -13))))} isDark={isDark} />
          <Btn label="ROT47" onClick={() => doAction(() => data.replace(/[!-~]/g, c => String.fromCharCode(33 + (c.charCodeAt(0) - 33 + 47) % 94)))} isDark={isDark} />
        </>}
      </div>
    </div>
  );
}

function Btn({ label, onClick, isDark, highlight }: { label: string; onClick: () => void; isDark: boolean; highlight?: boolean }) {
  return (
    <button onClick={onClick} className="px-2 py-1 text-[9px] font-mono rounded border transition-colors"
      style={{
        borderColor: highlight ? 'var(--accent)' : isDark ? '#2a2a2a' : '#ddd',
        color: highlight ? 'var(--accent)' : isDark ? '#999' : '#666',
      }}
    >{label}</button>
  );
}
