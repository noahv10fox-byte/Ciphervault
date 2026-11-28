// ─── CipherVault Advanced Tools ───
// HMAC, CRC32, Base58, Morse, UUID, case converters, colour, entropy, diff, SQL

const encoder = new TextEncoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

// ═══════════════════════════════════════════════════════════
// HMAC (Web Crypto)
// ═══════════════════════════════════════════════════════════

export async function hmacData(
  input: string,
  key: string,
  algo: 'SHA-256' | 'SHA-512' = 'SHA-256',
): Promise<string> {
  if (!key) throw new Error('HMAC key cannot be empty');
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(key),
    { name: 'HMAC', hash: algo },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(input));
  return bytesToHex(new Uint8Array(sig));
}

// ═══════════════════════════════════════════════════════════
// CRC32 / Adler32
// ═══════════════════════════════════════════════════════════

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

export function crc32(input: string): string {
  let crc = 0xffffffff;
  for (const b of encoder.encode(input)) crc = CRC32_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

export function adler32(input: string): string {
  let a = 1;
  let b = 0;
  for (const byte of encoder.encode(input)) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return (((b << 16) | a) >>> 0).toString(16).padStart(8, '0');
}

// ═══════════════════════════════════════════════════════════
// Base58 (Bitcoin alphabet)
// ═══════════════════════════════════════════════════════════

const B58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function toBase58(input: string): string {
  const bytes = encoder.encode(input);
  if (bytes.length === 0) return '';
  let num = 0n;
  for (const b of bytes) num = (num << 8n) | BigInt(b);

  let result = '';
  while (num > 0n) {
    result = B58_ALPHABET[Number(num % 58n)] + result;
    num /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    result = B58_ALPHABET[0] + result;
  }
  return result;
}

export function fromBase58(input: string): string {
  const s = input.trim();
  if (!s) return '';
  let num = 0n;
  for (const c of s) {
    const idx = B58_ALPHABET.indexOf(c);
    if (idx === -1) throw new Error(`Invalid Base58 character: ${c}`);
    num = num * 58n + BigInt(idx);
  }
  let leadingZeros = 0;
  while (leadingZeros < s.length && s[leadingZeros] === B58_ALPHABET[0]) leadingZeros++;

  const hex = num.toString(16);
  const body = num === 0n ? new Uint8Array(0) : hexToBytes(hex.padStart(hex.length + (hex.length % 2), '0'));
  const result = new Uint8Array(leadingZeros + body.length);
  result.set(body, leadingZeros);
  return new TextDecoder().decode(result);
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  return bytes;
}

// ═══════════════════════════════════════════════════════════
// Morse code
// ═══════════════════════════════════════════════════════════

const MORSE_TABLE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
  5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.',
  '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-',
  '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.',
  ' ': '/',
};

const REVERSE_MORSE: Record<string, string> = {};
for (const [k, v] of Object.entries(MORSE_TABLE)) REVERSE_MORSE[v] = k;
REVERSE_MORSE['/'] = ' ';

export function toMorse(input: string): string {
  return input
    .toUpperCase()
    .split('')
    .map(c => MORSE_TABLE[c] ?? c)
    .join(' ');
}

export function fromMorse(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map(s => REVERSE_MORSE[s] ?? s)
    .join('');
}

// ═══════════════════════════════════════════════════════════
// Quoted-Printable (RFC 2045)
// ═══════════════════════════════════════════════════════════

const QP_MAX_LINE = 76;

export function toQuotedPrintable(input: string): string {
  const text = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines: string[] = [];
  let current = '';

  const endLine = (soft: boolean) => {
    const withoutTrailingSpace = current.replace(/ $/, '=20');
    lines.push(soft ? withoutTrailingSpace + '=' : withoutTrailingSpace);
    current = '';
  };

  for (const b of encoder.encode(text)) {
    if (b === 0x0a) {
      endLine(false);
      continue;
    }
    const token =
      b === 0x20 || b === 0x09 || b === 0x3d || b < 0x21 || b > 0x7e
        ? '=' + b.toString(16).toUpperCase().padStart(2, '0')
        : String.fromCharCode(b);
    if (current.length + token.length > QP_MAX_LINE - 1) endLine(true);
    current += token;
  }
  if (current.length > 0 || lines.length === 0) endLine(false);
  return lines.join('\r\n');
}

export function fromQuotedPrintable(input: string): string {
  const cleaned = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i] === '=') {
      const pair = cleaned.slice(i + 1, i + 3);
      if (!/^[0-9A-Fa-f]{2}$/.test(pair)) throw new Error('Invalid Quoted-Printable escape');
      bytes.push(parseInt(pair, 16));
      i += 2;
    } else {
      bytes.push(cleaned.charCodeAt(i) & 0xff);
    }
  }
  // Normalise the CRLF line endings that QP mandates back to LF for display.
  return new TextDecoder().decode(new Uint8Array(bytes)).replace(/\r\n/g, '\n');
}

// ═══════════════════════════════════════════════════════════
// UUID v4 (cryptographically random)
// ═══════════════════════════════════════════════════════════

export function generateUUIDv4(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateUUIDs(count: number): string {
  const safe = Math.min(1000, Math.max(1, Math.floor(count) || 1));
  return Array.from({ length: safe }, () => generateUUIDv4()).join('\n');
}

// ═══════════════════════════════════════════════════════════
// Lorem Ipsum
// ═══════════════════════════════════════════════════════════

const LOREM_WORDS = (
  'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore ' +
  'et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut ' +
  'aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse ' +
  'cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa ' +
  'qui officia deserunt mollit anim id est laborum'
).split(' ');

export function loremIpsum(paragraphs: number, wordsPerParagraph: number): string {
  const p = Math.min(20, Math.max(1, Math.floor(paragraphs) || 1));
  const w = Math.min(500, Math.max(1, Math.floor(wordsPerParagraph) || 1));
  const result: string[] = [];
  for (let i = 0; i < p; i++) {
    const words: string[] = [];
    for (let j = 0; j < w; j++) words.push(LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)]);
    result.push(words.join(' ') + '.');
  }
  return result.join('\n\n');
}

// ═══════════════════════════════════════════════════════════
// Case converters
// ═══════════════════════════════════════════════════════════

export function toUpperCase(input: string): string {
  return input.toUpperCase();
}

export function toLowerCase(input: string): string {
  return input.toLowerCase();
}

export function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/(^|[\s\-([{"])([a-z])/g, (_, prefix: string, letter: string) => prefix + letter.toUpperCase());
}

function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
}

export function toSnakeCase(input: string): string {
  return splitWords(input).map(w => w.toLowerCase()).join('_');
}

export function toKebabCase(input: string): string {
  return splitWords(input).map(w => w.toLowerCase()).join('-');
}

export function toCamelCase(input: string): string {
  return splitWords(input)
    .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join('');
}

export function toPascalCase(input: string): string {
  return splitWords(input)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

export function reverseString(input: string): string {
  return Array.from(input).reverse().join('');
}

// ═══════════════════════════════════════════════════════════
// Colour converter
// ═══════════════════════════════════════════════════════════

function parseHexColor(hex: string): [number, number, number] {
  let clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) clean = clean.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(clean)) throw new Error('Invalid hex colour: expected #RGB or #RRGGBB');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function hexToRgb(hex: string): string {
  const [r, g, b] = parseHexColor(hex);
  return `rgb(${r}, ${g}, ${b})`;
}

export function rgbToHex(rgb: string): string {
  const m = rgb.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (!m) throw new Error('Invalid RGB colour');
  const channels = [m[1], m[2], m[3]].map(Number);
  if (channels.some(c => c < 0 || c > 255)) throw new Error('RGB channels must be between 0 and 255');
  return '#' + channels.map(c => c.toString(16).padStart(2, '0')).join('');
}

export function hexToHsl(hex: string): string {
  const [r255, g255, b255] = parseHexColor(hex);
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

// ═══════════════════════════════════════════════════════════
// Character frequency / entropy
// ═══════════════════════════════════════════════════════════

export function charFrequency(input: string): { char: string; count: number; pct: number }[] {
  if (input.length === 0) return [];
  const map = new Map<string, number>();
  for (const c of input) map.set(c, (map.get(c) ?? 0) + 1);
  return Array.from(map, ([char, count]) => ({ char, count, pct: (count / input.length) * 100 }))
    .sort((a, b) => b.count - a.count || a.char.localeCompare(b.char));
}

export function shannonEntropy(input: string): number {
  if (input.length === 0) return 0;
  return charFrequency(input).reduce((sum, f) => {
    const p = f.count / input.length;
    return sum - p * Math.log2(p);
  }, 0);
}

export function entropyAnalysis(input: string): string {
  if (input.length === 0) return 'Empty input: no entropy to analyse.';
  const e = shannonEntropy(input);
  const maxEntropy = Math.log2(Math.min(input.length, 256));
  const ratio = maxEntropy === 0 ? 0 : e / maxEntropy;
  const verdict =
    ratio > 0.85
      ? 'HIGH — looks encrypted, compressed or random'
      : ratio > 0.65
        ? 'MEDIUM — mixed content (code, structured data)'
        : 'LOW — looks like plaintext or natural language';

  const freq = charFrequency(input);
  const label = (c: string) => (c === '\n' ? '\\n' : c === '\t' ? '\\t' : c === ' ' ? 'SPC' : c);
  const top5 = freq.slice(0, 5).map(f => `'${label(f.char)}' ${f.pct.toFixed(1)}%`).join(', ');

  return [
    `Shannon entropy: ${e.toFixed(4)} bits/char`,
    `Maximum for this input: ${maxEntropy.toFixed(4)} bits/char`,
    `Ratio: ${(ratio * 100).toFixed(1)}%`,
    `Verdict: ${verdict}`,
    `Total chars: ${input.length}`,
    `Unique chars: ${freq.length}`,
    `Top 5: ${top5}`,
  ].join('\n');
}

// ═══════════════════════════════════════════════════════════
// Diff (longest-common-subsequence, line based)
// ═══════════════════════════════════════════════════════════

export function simpleDiff(a: string, b: string): string {
  const left = a.replace(/\r\n/g, '\n').split('\n');
  const right = b.replace(/\r\n/g, '\n').split('\n');
  const n = left.length;
  const m = right.length;

  // Guard against quadratic blow-ups on very large inputs.
  if (n * m > 4_000_000) {
    const out: string[] = [];
    for (let i = 0; i < Math.max(n, m); i++) {
      const la = left[i];
      const lb = right[i];
      if (la === undefined) out.push(`+ ${lb}`);
      else if (lb === undefined) out.push(`- ${la}`);
      else if (la === lb) out.push(`  ${la}`);
      else {
        out.push(`- ${la}`);
        out.push(`+ ${lb}`);
      }
    }
    return out.join('\n');
  }

  const width = m + 1;
  const dp = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * width + j] =
        left[i] === right[j]
          ? dp[(i + 1) * width + j + 1] + 1
          : Math.max(dp[(i + 1) * width + j], dp[i * width + j + 1]);
    }
  }

  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (left[i] === right[j]) {
      out.push(`  ${left[i]}`);
      i++;
      j++;
    } else if (dp[(i + 1) * width + j] >= dp[i * width + j + 1]) {
      out.push(`- ${left[i++]}`);
    } else {
      out.push(`+ ${right[j++]}`);
    }
  }
  while (i < n) out.push(`- ${left[i++]}`);
  while (j < m) out.push(`+ ${right[j++]}`);
  return out.join('\n');
}

// ═══════════════════════════════════════════════════════════
// SQL formatter (tokeniser based: strings and comments are preserved)
// ═══════════════════════════════════════════════════════════

type SqlToken = { kind: 'word' | 'text' | 'space' | 'punct'; value: string };

const SQL_PHRASES = [
  'ORDER BY', 'GROUP BY', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'OUTER JOIN', 'FULL JOIN',
  'CROSS JOIN', 'UNION ALL', 'IS NOT NULL', 'IS NULL', 'NOT IN', 'INSERT INTO', 'DELETE FROM',
  'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE', 'NULLS FIRST', 'NULLS LAST', 'PARTITION BY',
];

const SQL_BREAK = new Set([
  ...SQL_PHRASES,
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'ON', 'SET',
  'VALUES', 'RETURNING', 'UPDATE', 'DELETE', 'INSERT', 'JOIN', 'WITH',
]);

const SQL_KEYWORDS = new Set([
  ...SQL_BREAK,
  'AS', 'ASC', 'DESC', 'IN', 'BETWEEN', 'LIKE', 'EXISTS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
  'DISTINCT', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'NOT', 'NULL', 'TRUE', 'FALSE', 'CREATE',
  'ALTER', 'DROP', 'TABLE', 'INDEX', 'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'DEFAULT',
]);

function tokenizeSql(sql: string): SqlToken[] {
  const tokens: SqlToken[] = [];
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (/\s/.test(c)) {
      let j = i + 1;
      while (j < sql.length && /\s/.test(sql[j])) j++;
      tokens.push({ kind: 'space', value: sql.slice(i, j) });
      i = j;
    } else if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === c) {
          if (sql[j + 1] === c) {
            j += 2;
            continue;
          }
          break;
        }
        j++;
      }
      tokens.push({ kind: 'text', value: sql.slice(i, j + 1) });
      i = j + 1;
    } else if (c === '-' && sql[i + 1] === '-') {
      let j = i;
      while (j < sql.length && sql[j] !== '\n') j++;
      tokens.push({ kind: 'text', value: sql.slice(i, j) });
      i = j;
    } else if (c === '/' && sql[i + 1] === '*') {
      let j = i + 2;
      while (j < sql.length && !(sql[j] === '*' && sql[j + 1] === '/')) j++;
      tokens.push({ kind: 'text', value: sql.slice(i, Math.min(j + 2, sql.length)) });
      i = Math.min(j + 2, sql.length);
    } else if (/[A-Za-z_$]/.test(c)) {
      let j = i + 1;
      while (j < sql.length && /[A-Za-z0-9_$]/.test(sql[j])) j++;
      tokens.push({ kind: 'word', value: sql.slice(i, j) });
      i = j;
    } else {
      tokens.push({ kind: 'punct', value: c });
      i++;
    }
  }
  return tokens;
}

/** Merge known multi-word keywords and collapse whitespace. */
function normalizeSqlTokens(tokens: SqlToken[]): SqlToken[] {
  const merged: SqlToken[] = [];
  for (const token of tokens) {
    if (token.kind === 'space') {
      if (merged.length > 0 && merged[merged.length - 1].kind !== 'space') merged.push(token);
      continue;
    }
    merged.push(token);
  }
  const out: SqlToken[] = [];
  for (let i = 0; i < merged.length; i++) {
    const token = merged[i];
    if (token.kind !== 'word') {
      out.push(token);
      continue;
    }
    let match: string | null = null;
    for (const phrase of SQL_PHRASES) {
      const parts = phrase.split(' ');
      if (parts.length !== 2) continue;
      if (token.value.toUpperCase() !== parts[0]) continue;
      const sep = merged[i + 1];
      const next = merged[i + 2];
      if (!sep || sep.kind !== 'space' || !next || next.kind !== 'word') continue;
      if (next.value.toUpperCase() !== parts[1]) continue;
      match = phrase;
      break;
    }
    if (match) {
      out.push({ kind: 'word', value: match });
      i += 2;
    } else {
      out.push(token);
    }
  }
  return out;
}

export function sqlFormat(input: string): string {
  const tokens = normalizeSqlTokens(tokenizeSql(input.replace(/\r\n/g, '\n').trim()));
  if (tokens.length === 0) return '';

  const lines: string[] = [];
  let line = '';
  let depth = 0;

  const indent = (extra = 0) => '  '.repeat(Math.max(0, depth + extra));
  const breakLine = (word?: string) => {
    if (line.trim()) lines.push(indent() + line.trim());
    line = word ?? '';
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.kind === 'space') {
      if (line.length > 0 && !line.endsWith(' ')) line += ' ';
      continue;
    }
    if (token.kind === 'punct') {
      if (token.value === '(') {
        line = line.replace(/ $/, '') + '(';
        depth++;
        continue;
      }
      if (token.value === ')') {
        depth = Math.max(0, depth - 1);
        line = line.replace(/ $/, '') + ')';
        continue;
      }
      if (token.value === ',') {
        line = line.replace(/ $/, '') + ', ';
        if (depth > 0) breakLine();
        continue;
      }
      line = line.replace(/ $/, '') + token.value;
      continue;
    }
    if (token.kind === 'text') {
      line += token.value;
      continue;
    }

    const upper = token.value.toUpperCase();
    if (SQL_BREAK.has(upper)) {
      breakLine();
      line = upper + ' ';
      continue;
    }
    line += SQL_KEYWORDS.has(upper) ? upper : token.value;
  }
  if (line.trim()) lines.push(indent() + line.trim());
  return lines.join('\n').replace(/[ \t]+$/gm, '');
}
