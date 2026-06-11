// ─── CipherVault Advanced Tools ───
// HMAC, CRC32, Base58, Morse, UUID, Case converters, Color, Entropy

// ═══════════════════════════════════════════════════════════
// HMAC (Web Crypto)
// ═══════════════════════════════════════════════════════════

export async function hmacData(
  input: string, key: string, algo: 'SHA-256' | 'SHA-512' = 'SHA-256'
): Promise<string> {
  const keyBytes = new TextEncoder().encode(key);
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: algo }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(input));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ═══════════════════════════════════════════════════════════
// CRC32 (table-driven)
// ═══════════════════════════════════════════════════════════

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c;
  }
  return t;
})();

export function crc32(input: string): string {
  let crc = 0xFFFFFFFF;
  const bytes = new TextEncoder().encode(input);
  for (const b of bytes) crc = CRC32_TABLE[(crc ^ b) & 0xFF] ^ (crc >>> 8);
  return ((crc ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0');
}

export function adler32(input: string): string {
  let a = 1, b = 0;
  for (const byte of new TextEncoder().encode(input)) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a).toString(16).padStart(8, '0');
}

// ═══════════════════════════════════════════════════════════
// Base58 (Bitcoin)
// ═══════════════════════════════════════════════════════════

const B58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function toBase58(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let num = 0n;
  for (const b of bytes) num = (num << 8n) | BigInt(b);
  if (num === 0n) return B58_ALPHABET[0];
  let result = '';
  while (num > 0n) {
    const rem = Number(num % 58n);
    result = B58_ALPHABET[rem] + result;
    num /= 58n;
  }
  // Leading zeros
  for (const b of bytes) {
    if (b === 0) result = B58_ALPHABET[0] + result;
    else break;
  }
  return result;
}

export function fromBase58(input: string): string {
  let num = 0n;
  for (const c of input) {
    const idx = B58_ALPHABET.indexOf(c);
    if (idx === -1) throw new Error(`Invalid Base58 char: ${c}`);
    num = num * 58n + BigInt(idx);
  }
  // Leading ones
  let leadingZeros = 0;
  for (const c of input) {
    if (c === B58_ALPHABET[0]) leadingZeros++;
    else break;
  }
  const hex = num.toString(16);
  const padded = (hex.length % 2 ? '0' : '') + hex;
  const bytes = new Uint8Array(leadingZeros + padded.length / 2);
  for (let i = 0; i < padded.length; i += 2) {
    bytes[leadingZeros + i / 2] = parseInt(padded.slice(i, i + 2), 16);
  }
  return new TextDecoder().decode(bytes);
}

// ═══════════════════════════════════════════════════════════
// Morse Code
// ═══════════════════════════════════════════════════════════

const MORSE_TABLE: Record<string, string> = {
  'A':'.-','B':'-...','C':'-.-.','D':'-..','E':'.','F':'..-.','G':'--.','H':'....',
  'I':'..','J':'.---','K':'-.-','L':'.-..','M':'--','N':'-.','O':'---','P':'.--.',
  'Q':'--.-','R':'.-.','S':'...','T':'-','U':'..-','V':'...-','W':'.--','X':'-..-',
  'Y':'-.--','Z':'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-',
  '5':'.....','6':'-....','7':'--...','8':'---..','9':'----.',
  '.':'.-.-.-',',':'--..--','?':'..--..',"'":'.----.','!':'-.-.--','/':'-..-.',
  '(':'-.--.',')':'-.--.-','&':'.-...',':':'---...',';':'-.-.-.','=':'-...-',
  '+':'.-.-.','-':'-....-','_':'..--.-','"':'.-..-.','$':'...-..-','@':'.--.-.',
  ' ':'/',
};
const REVERSE_MORSE: Record<string, string> = {};
for (const [k, v] of Object.entries(MORSE_TABLE)) REVERSE_MORSE[v] = k;

export function toMorse(input: string): string {
  return input.toUpperCase().split('').map(c => MORSE_TABLE[c] || c).join(' ');
}

export function fromMorse(input: string): string {
  return input.split(' ').map(s => REVERSE_MORSE[s] || s).join('');
}

// ═══════════════════════════════════════════════════════════
// Quoted-Printable
// ═══════════════════════════════════════════════════════════

export function toQuotedPrintable(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const lines: string[] = [];
  let line = '';
  for (const b of bytes) {
    const enc = (b < 33 || b > 126 || b === 61) ? '=' + b.toString(16).toUpperCase().padStart(2, '0') : String.fromCharCode(b);
    if (line.length + enc.length > 75) { lines.push(line + '='); line = ''; }
    line += enc;
  }
  if (line) lines.push(line);
  return lines.join('\r\n');
}

export function fromQuotedPrintable(input: string): string {
  const cleaned = input.replace(/=\r?\n/g, '');
  const result: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i] === '=' && i + 2 < cleaned.length) {
      result.push(parseInt(cleaned.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      result.push(cleaned.charCodeAt(i));
    }
  }
  return new TextDecoder().decode(new Uint8Array(result));
}

// ═══════════════════════════════════════════════════════════
// UUID / GUID Generator
// ═══════════════════════════════════════════════════════════

export function generateUUIDv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

export function generateUUIDs(count: number): string {
  return Array.from({ length: count }, () => generateUUIDv4()).join('\n');
}

// ═══════════════════════════════════════════════════════════
// Lorem Ipsum
// ═══════════════════════════════════════════════════════════

const LOREM_WORDS = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt mollit anim id est laborum'.split(' ');

export function loremIpsum(paragraphs: number, wordsPerParagraph: number): string {
  const result: string[] = [];
  for (let p = 0; p < paragraphs; p++) {
    const words: string[] = [];
    for (let w = 0; w < wordsPerParagraph; w++) {
      words.push(LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)]);
    }
    result.push(words.join(' ') + '.');
  }
  return result.join('\n\n');
}

// ═══════════════════════════════════════════════════════════
// Case converters
// ═══════════════════════════════════════════════════════════

export function toUpperCase(input: string): string { return input.toUpperCase(); }
export function toLowerCase(input: string): string { return input.toLowerCase(); }
export function toTitleCase(input: string): string {
  return input.replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
}
export function toSnakeCase(input: string): string {
  return input.replace(/[A-Z]/g, m => '_' + m.toLowerCase()).replace(/^_/, '').replace(/[\s-]+/g, '_').toLowerCase();
}
export function toCamelCase(input: string): string {
  const s = input.replace(/[_\s-]+(.)?/g, (_, c) => c ? c.toUpperCase() : '');
  return s.charAt(0).toLowerCase() + s.slice(1);
}
export function toKebabCase(input: string): string {
  return input.replace(/[A-Z]/g, m => '-' + m.toLowerCase()).replace(/^\-/, '').replace(/[\s_]+/g, '-').toLowerCase();
}
export function toPascalCase(input: string): string {
  const s = input.replace(/[_\s-]+(.)?/g, (_, c) => c ? c.toUpperCase() : '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function reverseString(input: string): string { return input.split('').reverse().join(''); }

// ═══════════════════════════════════════════════════════════
// Color converter
// ═══════════════════════════════════════════════════════════

export function hexToRgb(hex: string): string {
  const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) throw new Error('Invalid hex color');
  const [r, g, b] = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  return `rgb(${r}, ${g}, ${b})`;
}

export function rgbToHex(rgb: string): string {
  const m = rgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  if (!m) throw new Error('Invalid RGB');
  return '#' + [m[1], m[2], m[3]].map(x => parseInt(x).toString(16).padStart(2, '0')).join('');
}

export function hexToHsl(hex: string): string {
  const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) throw new Error('Invalid hex');
  let r = parseInt(m[1], 16) / 255, g = parseInt(m[2], 16) / 255, b = parseInt(m[3], 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

// ═══════════════════════════════════════════════════════════
// Payload generator
// ═══════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════
// Character frequency / entropy
// ═══════════════════════════════════════════════════════════

export function charFrequency(input: string): { char: string; count: number; pct: number }[] {
  const map: Record<string, number> = {};
  for (const c of input) map[c] = (map[c] || 0) + 1;
  return Object.entries(map)
    .map(([char, count]) => ({ char, count, pct: (count / input.length) * 100 }))
    .sort((a, b) => b.count - a.count);
}

export function shannonEntropy(input: string): number {
  const freq = charFrequency(input);
  return -freq.reduce((sum, f) => {
    const p = f.count / input.length;
    return sum + p * Math.log2(p);
  }, 0);
}

export function entropyAnalysis(input: string): string {
  const e = shannonEntropy(input);
  const maxEntropy = Math.log2(Math.min(input.length, 256));
  const ratio = e / maxEntropy;
  let verdict: string;
  if (ratio > 0.85) verdict = 'HIGH — Likely encrypted/compressed/random data';
  else if (ratio > 0.65) verdict = 'MEDIUM — Mixed content (code, structured data)';
  else verdict = 'LOW — Likely plaintext/natural language';

  const freq = charFrequency(input);
  const top5 = freq.slice(0, 5).map(f => `'${f.char === '\n' ? '\\n' : f.char === ' ' ? 'SPC' : f.char}' ${f.pct.toFixed(1)}%`).join(', ');

  return [
    `Shannon Entropy: ${e.toFixed(4)} bits/char`,
    `Max possible: ${maxEntropy.toFixed(4)} bits/char`,
    `Ratio: ${(ratio * 100).toFixed(1)}%`,
    `Verdict: ${verdict}`,
    `Total chars: ${input.length}`,
    `Unique chars: ${freq.length}`,
    `Top 5: ${top5}`,
  ].join('\n');
}

// ═══════════════════════════════════════════════════════════
// Diff checker
// ═══════════════════════════════════════════════════════════

export function simpleDiff(a: string, b: string): string {
  const linesA = a.split('\n');
  const linesB = b.split('\n');
  const result: string[] = [];
  const maxLen = Math.max(linesA.length, linesB.length);
  for (let i = 0; i < maxLen; i++) {
    const la = linesA[i] ?? '';
    const lb = linesB[i] ?? '';
    if (la === lb) {
      result.push(`  ${i + 1}: ${la}`);
    } else {
      if (la !== undefined && la !== '') result.push(`- ${i + 1}: ${la}`);
      if (lb !== undefined && lb !== '') result.push(`+ ${i + 1}: ${lb}`);
    }
  }
  return result.join('\n');
}

// ═══════════════════════════════════════════════════════════
// SQL Formatter
// ═══════════════════════════════════════════════════════════

export function sqlFormat(input: string): string {
  const keywords = ['SELECT','FROM','WHERE','AND','OR','JOIN','LEFT JOIN','RIGHT JOIN','INNER JOIN','OUTER JOIN',
    'ON','AS','ORDER BY','GROUP BY','HAVING','LIMIT','OFFSET','INSERT INTO','VALUES','UPDATE','SET',
    'DELETE FROM','CREATE TABLE','ALTER TABLE','DROP TABLE','UNION','UNION ALL','IN','NOT IN','BETWEEN',
    'LIKE','IS NULL','IS NOT NULL','EXISTS','CASE','WHEN','THEN','ELSE','END','DISTINCT','COUNT',
    'SUM','AVG','MIN','MAX','ASC','DESC','NULLS FIRST','NULLS LAST','WITH','RETURNING'];
  let result = input.replace(/\s+/g, ' ').trim();
  for (const kw of keywords) {
    const re = new RegExp(`\\b(${kw.replace(/ /g, '\\s+')})\\b`, 'gi');
    result = result.replace(re, '\n$1');
  }
  result = result.replace(/\n{3,}/g, '\n\n');
  const lines = result.split('\n');
  let indent = 0;
  return lines.map(line => {
    const trimmed = line.trim();
    if (/^\)/.test(trimmed)) indent = Math.max(0, indent - 1);
    if (/^(END|ELSE)/i.test(trimmed)) indent = Math.max(0, indent - 1);
    const out = '  '.repeat(indent) + trimmed;
    if (/\($/.test(trimmed)) indent++;
    if (/^(CASE|BEGIN)/i.test(trimmed)) indent++;
    return out;
  }).join('\n');
}
