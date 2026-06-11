// ─── CipherVault — All data transformation operations ───
// Zero runtime dependencies. MD5 is pure TS; rest uses Web Crypto API.

// ═══════════════════════════════════════════════════════════
// MD5 (pure TypeScript — Web Crypto doesn't expose MD5)
// ═══════════════════════════════════════════════════════════

function md5Cycle(_unused: Uint32Array, m: Uint32Array, h0: number, h1: number, h2: number, h3: number): [number,number,number,number] {
  let a = h0, bb = h1, c = h2, d = h3;
  const S: number[][] = [
    [7,12,17,22],[5,9,14,20],[4,11,16,23],[6,10,15,21]
  ];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  }

  for (let i = 0; i < 64; i++) {
    let f: number, g: number;
    if (i < 16) { f = (bb & c) | (~bb & d); g = i; }
    else if (i < 32) { f = (d & bb) | (~d & c); g = (5 * i + 1) % 16; }
    else if (i < 48) { f = bb ^ c ^ d; g = (3 * i + 5) % 16; }
    else { f = c ^ (bb | ~d); g = (7 * i) % 16; }
    const temp = d >>> 0;
    d = c; c = bb;
    const x = (a + f + K[i] + m[g]) >>> 0;
    bb = (bb + ((x << S[Math.floor(i/16)][i%4]) | (x >>> (32 - S[Math.floor(i/16)][i%4])))) >>> 0;
    a = temp;
  }
  return [(h0 + a) >>> 0, (h1 + bb) >>> 0, (h2 + c) >>> 0, (h3 + d) >>> 0];
}

export function md5(input: string): string {
  const msg = new TextEncoder().encode(input);
  const ml = msg.length * 8;
  const paddedLen = (((msg.length + 8) >>> 6) + 1) << 6;
  const padded = new Uint8Array(paddedLen * 4);
  padded.set(msg);
  padded[msg.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, ml, true); // little-endian bit length

  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476;
  for (let i = 0; i < padded.length; i += 64) {
    const m = new Uint32Array(16);
    for (let j = 0; j < 16; j++) {
      m[j] = dv.getUint32(i + j * 4, true);
    }
    [h0, h1, h2, h3] = md5Cycle(new Uint32Array(16), m, h0, h1, h2, h3);
  }

  const out = new Uint8Array(16);
  const outDv = new DataView(out.buffer);
  outDv.setUint32(0, h0, true); outDv.setUint32(4, h1, true);
  outDv.setUint32(8, h2, true); outDv.setUint32(12, h3, true);
  return Array.from(out).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ═══════════════════════════════════════════════════════════
// Encode / Decode
// ═══════════════════════════════════════════════════════════

export function toBase64(input: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(input);
  const binary = Array.from(bytes).map(b => String.fromCharCode(b)).join('');
  let b64 = btoa(binary);
  if (urlSafe) b64 = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return b64;
}

export function fromBase64(input: string, urlSafe = false): string {
  let b64 = input;
  if (urlSafe) {
    b64 = b64.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
  }
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function toHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function fromHex(input: string): string {
  const hex = input.replace(/^0x/i, '').replace(/\s/g, '');
  if (hex.length % 2 !== 0) throw new Error('Hex string must have even length');
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return new TextDecoder().decode(bytes);
}

export function toUrlEncode(input: string): string {
  return encodeURIComponent(input);
}

export function fromUrlEncode(input: string): string {
  return decodeURIComponent(input);
}

export function toBinary(input: string): string {
  return Array.from(new TextEncoder().encode(input))
    .map(b => b.toString(2).padStart(8, '0'))
    .join(' ');
}

export function fromBinary(input: string): string {
  const bits = input.replace(/\s/g, '');
  if (bits.length % 8 !== 0) throw new Error('Binary string length must be multiple of 8');
  const bytes = new Uint8Array(bits.length / 8);
  for (let i = 0; i < bits.length; i += 8) {
    bytes[i / 8] = parseInt(bits.slice(i, i + 8), 2);
  }
  return new TextDecoder().decode(bytes);
}

export function toROT13(input: string): string {
  return input.replace(/[a-zA-Z]/g, c =>
    String.fromCharCode(c.charCodeAt(0) + (c.toLowerCase() < 'n' ? 13 : -13))
  );
}
export const fromROT13 = toROT13; // ROT13 is self-inverse

// Base32 (RFC 4648)
const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function toBase32(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bits = '', result = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  for (let i = 0; i < bits.length; i += 5) {
    const chunk = bits.slice(i, i + 5).padEnd(5, '0');
    result += B32_ALPHABET[parseInt(chunk, 2)];
  }
  const padding = (8 - (result.length % 8)) % 8;
  return result + '='.repeat(padding);
}

export function fromBase32(input: string): string {
  const cleaned = input.toUpperCase().replace(/=+$/, '').replace(/\s/g, '');
  let bits = '';
  for (const c of cleaned) {
    const idx = B32_ALPHABET.indexOf(c);
    if (idx === -1) throw new Error(`Invalid Base32 character: ${c}`);
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes[i / 8] = parseInt(bits.slice(i, i + 8), 2);
  }
  return new TextDecoder().decode(bytes);
}

// Base85 (ASCII85 / Adobe)
export function toBase85(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let result = '<~', i = 0;
  while (i < bytes.length) {
    const chunk = bytes.slice(i, Math.min(i + 4, bytes.length));
    const pad = 4 - chunk.length;
    let n = 0;
    for (const b of chunk) n = (n << 8) | b;
    n <<= pad * 8;
    if (n === 0 && pad === 0) { result += 'z'; i += 4; continue; }
    const encoded = [];
    for (let j = 4; j >= pad; j--) {
      encoded.push(String.fromCharCode(33 + (n % 85)));
      n = Math.floor(n / 85);
    }
    result += encoded.reverse().join('');
    i += 4;
  }
  return result + '~>';
}

export function fromBase85(input: string): string {
  const cleaned = input.replace(/^<~/, '').replace(/~>$/, '').replace(/\s/g, '');
  const result: number[] = [];
  let i = 0;
  while (i < cleaned.length) {
    if (cleaned[i] === 'z') { result.push(0,0,0,0); i++; continue; }
    const chunk = cleaned.slice(i, Math.min(i + 5, cleaned.length));
    const pad = 5 - chunk.length;
    let n = 0;
    for (const c of chunk) {
      if (c < '!' || c > 'u') throw new Error(`Invalid Base85 character: ${c}`);
      n = n * 85 + (c.charCodeAt(0) - 33);
    }
    for (let j = 0; j < pad; j++) n = n * 85 + 84;
    const decoded = [ (n >>> 24) & 0xFF, (n >>> 16) & 0xFF, (n >>> 8) & 0xFF, n & 0xFF ];
    result.push(...decoded.slice(0, 4 - Math.min(5 - chunk.length, 5)));
    i += 5;
  }
  return new TextDecoder().decode(new Uint8Array(result));
}

// ═══════════════════════════════════════════════════════════
// Hashing via Web Crypto API (+ our MD5)
// ═══════════════════════════════════════════════════════════

export type HashAlgo = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512';
export type HashOutputFormat = 'hex-lower' | 'hex-upper' | 'base64';

function bufferToHex(buf: ArrayBuffer, upper = false): string {
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join(upper ? '' : '')
    .replace(/./g, c => upper ? c.toUpperCase() : c);
}

function bufferToBase64(buf: ArrayBuffer): string {
  const binary = String.fromCharCode(...new Uint8Array(buf));
  return btoa(binary);
}

export async function hashData(
  input: string,
  algo: HashAlgo,
  format: HashOutputFormat = 'hex-lower'
): Promise<string> {
  if (algo === 'MD5') {
    const hex = md5(input);
    if (format === 'hex-upper') return hex.toUpperCase();
    if (format === 'base64') {
      const bytes = new Uint8Array(hex.match(/.{2}/g)!.map(b => parseInt(b, 16)));
      return btoa(String.fromCharCode(...bytes));
    }
    return hex;
  }

  const algoMap: Record<string, string> = {
    'SHA-1': 'SHA-1', 'SHA-256': 'SHA-256', 'SHA-512': 'SHA-512',
  };

  const buf = await crypto.subtle.digest(algoMap[algo], new TextEncoder().encode(input));
  if (format === 'base64') return bufferToBase64(buf);
  return bufferToHex(buf, format === 'hex-upper');
}

// ═══════════════════════════════════════════════════════════
// AES-256-GCM Encryption
// ═══════════════════════════════════════════════════════════

async function deriveKey(password: string, salt?: Uint8Array): Promise<{ key: CryptoKey; salt: Uint8Array }> {
  const s: Uint8Array = salt || new Uint8Array(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const keyMaterial = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: s as BufferSource, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  return { key, salt: s };
}

export async function aesEncrypt(input: string, password: string): Promise<string> {
  const { key, salt } = await deriveKey(password);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(input)
  );
  // Format: salt (16) + iv (12) + ciphertext + auth_tag (16 appended by GCM)
  const combined = new Uint8Array(16 + 12 + encrypted.byteLength);
  combined.set(salt, 0);
  combined.set(iv, 16);
  combined.set(new Uint8Array(encrypted), 28);
  const binary = String.fromCharCode(...combined);
  return 'AES256:' + btoa(binary);
}

export async function aesDecrypt(input: string, password: string): Promise<string> {
  const cleaned = input.replace(/^AES256:/, '');
  const combined = Uint8Array.from(atob(cleaned), c => c.charCodeAt(0));
  const salt = combined.slice(0, 16);
  const iv = combined.slice(16, 28);
  const ciphertext = combined.slice(28);

  const { key } = await deriveKey(password, salt);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );
  return new TextDecoder().decode(decrypted);
}

// ═══════════════════════════════════════════════════════════
// XOR Cipher
// ═══════════════════════════════════════════════════════════

export function xorEncryptDecrypt(input: string, key: string, outputHex = true): string {
  const inBytes = new TextEncoder().encode(input);
  const keyBytes = new TextEncoder().encode(key);
  const out = new Uint8Array(inBytes.length);
  for (let i = 0; i < inBytes.length; i++) {
    out[i] = inBytes[i] ^ keyBytes[i % keyBytes.length];
  }
  if (outputHex) {
    return Array.from(out).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return new TextDecoder().decode(out);
}

// ═══════════════════════════════════════════════════════════
// JWT Decode
// ═══════════════════════════════════════════════════════════

export function jwtDecode(token: string): { header: string; payload: string } | { error: string } {
  const parts = token.split('.');
  if (parts.length < 2) return { error: 'Invalid JWT: expected at least 2 segments' };
  try {
    const header = JSON.stringify(JSON.parse(fromBase64(parts[0], true)), null, 2);
    const payload = JSON.stringify(JSON.parse(fromBase64(parts[1], true)), null, 2);
    return { header, payload };
  } catch {
    return { error: 'Invalid JWT: segments are not valid Base64-URL JSON' };
  }
}

// ═══════════════════════════════════════════════════════════
// Timestamp
// ═══════════════════════════════════════════════════════════

export function epochToHuman(epoch: number): string {
  const d = new Date(epoch * 1000);
  return d.toISOString() + '\n' + d.toUTCString() + '\n' + d.toLocaleString();
}

export function humanToEpoch(input: string): number {
  const d = new Date(input);
  if (isNaN(d.getTime())) throw new Error('Invalid date string');
  return Math.floor(d.getTime() / 1000);
}
