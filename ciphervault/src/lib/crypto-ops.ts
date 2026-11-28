// ─── CipherVault — All data transformation operations ───
// Zero runtime dependencies. MD5 is pure TS; the rest uses the Web Crypto API.

// ═══════════════════════════════════════════════════════════
// Byte helpers
// ═══════════════════════════════════════════════════════════

const encoder = new TextEncoder();

export function bytesToHex(bytes: Uint8Array, upper = false): string {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return upper ? out.toUpperCase() : out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, '').replace(/\s+/g, '');
  if (clean.length % 2 !== 0) throw new Error('Hex string must have an even number of digits');
  if (!/^[0-9a-f]*$/i.test(clean)) throw new Error('Hex string contains non-hexadecimal characters');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  return bytes;
}

/** Convert bytes to a binary string without blowing the call stack on large inputs. */
function bytesToBinaryString(bytes: Uint8Array): string {
  let out = '';
  const CHUNK = 0x2000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return out;
}

function binaryStringToBytes(binary: string): Uint8Array {
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// ═══════════════════════════════════════════════════════════
// MD5 (pure TypeScript — Web Crypto doesn't expose MD5)
// ═══════════════════════════════════════════════════════════

const MD5_SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = (() => {
  const k = new Uint32Array(64);
  for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x1_0000_0000) >>> 0;
  return k;
})();

/** MD5 digest of raw bytes, as a 16-byte array. */
export function md5Bytes(input: Uint8Array): Uint8Array {
  const bitLength = input.length * 8;
  // Pad with 0x80, zeroes, and the 64-bit little-endian bit length.
  const paddedLength = (((input.length + 8) >>> 6) + 1) << 6;
  const padded = new Uint8Array(paddedLength);
  padded.set(input);
  padded[input.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, bitLength >>> 0, true);
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 0x1_0000_0000), true);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;

  const m = new Uint32Array(16);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let j = 0; j < 16; j++) m[j] = view.getUint32(offset + j * 4, true);

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;

    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const sum = (a + f + MD5_K[i] + m[g]) >>> 0;
      const rotated = ((sum << MD5_SHIFTS[i]) | (sum >>> (32 - MD5_SHIFTS[i]))) >>> 0;
      a = d;
      d = c;
      c = b;
      b = (b + rotated) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
  }

  const digest = new Uint8Array(16);
  const out = new DataView(digest.buffer);
  out.setUint32(0, h0, true);
  out.setUint32(4, h1, true);
  out.setUint32(8, h2, true);
  out.setUint32(12, h3, true);
  return digest;
}

export function md5(input: string): string {
  return bytesToHex(md5Bytes(encoder.encode(input)));
}

// ═══════════════════════════════════════════════════════════
// Encode / Decode
// ═══════════════════════════════════════════════════════════

export function toBase64(input: string, urlSafe = false): string {
  let b64 = btoa(bytesToBinaryString(encoder.encode(input)));
  if (urlSafe) b64 = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return b64;
}

export function fromBase64(input: string, urlSafe = false): string {
  let b64 = input.trim();
  if (urlSafe) b64 = b64.replace(/-/g, '+').replace(/_/g, '/');
  b64 = b64.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) throw new Error('Invalid Base64 input');
  if (b64.length % 4 !== 0) b64 = b64.padEnd(b64.length + (4 - (b64.length % 4)), '=');
  let binary: string;
  try {
    binary = atob(b64);
  } catch {
    throw new Error('Invalid Base64 input');
  }
  return new TextDecoder().decode(binaryStringToBytes(binary));
}

export function toHex(input: string): string {
  return bytesToHex(encoder.encode(input));
}

export function fromHex(input: string): string {
  return new TextDecoder().decode(hexToBytes(input));
}

export function toUrlEncode(input: string): string {
  return encodeURIComponent(input);
}

export function fromUrlEncode(input: string): string {
  try {
    return decodeURIComponent(input);
  } catch {
    throw new Error('Invalid URL-encoded input');
  }
}

export function toBinary(input: string): string {
  return Array.from(encoder.encode(input))
    .map(b => b.toString(2).padStart(8, '0'))
    .join(' ');
}

export function fromBinary(input: string): string {
  const bits = input.replace(/\s+/g, '');
  if (bits.length % 8 !== 0) throw new Error('Binary string length must be a multiple of 8');
  if (!/^[01]*$/.test(bits)) throw new Error('Binary string may only contain 0 and 1');
  const bytes = new Uint8Array(bits.length / 8);
  for (let i = 0; i < bits.length; i += 8) bytes[i / 8] = parseInt(bits.slice(i, i + 8), 2);
  return new TextDecoder().decode(bytes);
}

export function toROT13(input: string): string {
  return input.replace(/[a-zA-Z]/g, c => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}
export const fromROT13 = toROT13; // ROT13 is self-inverse

// Base32 (RFC 4648)
const B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function toBase32(input: string): string {
  const bytes = encoder.encode(input);
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let result = '';
  for (let i = 0; i < bits.length; i += 5) {
    result += B32_ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  }
  return result + '='.repeat((8 - (result.length % 8)) % 8);
}

export function fromBase32(input: string): string {
  const cleaned = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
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

// Base85 (ASCII85 / Adobe flavour: <~ ... ~> with `z` for four zero bytes)
export function toBase85(input: string): string {
  const bytes = encoder.encode(input);
  let out = '<~';
  for (let i = 0; i < bytes.length; i += 4) {
    const chunk = bytes.subarray(i, Math.min(i + 4, bytes.length));
    const padding = 4 - chunk.length;
    let n = 0;
    for (let j = 0; j < 4; j++) n = n * 256 + (chunk[j] ?? 0);
    if (n === 0 && padding === 0) {
      out += 'z';
      continue;
    }
    const digits: string[] = [];
    for (let j = 0; j < 5; j++) {
      digits.unshift(String.fromCharCode(33 + (n % 85)));
      n = Math.floor(n / 85);
    }
    out += digits.slice(0, 5 - padding).join('');
  }
  return out + '~>';
}

export function fromBase85(input: string): string {
  const cleaned = input
    .trim()
    .replace(/^<~/, '')
    .replace(/~>$/, '')
    .replace(/\s+/g, '');

  const out: number[] = [];
  let group: number[] = [];

  const flush = (digits: number[], partial: boolean) => {
    let n = 0;
    for (let i = 0; i < 5; i++) n = n * 85 + (i < digits.length ? digits[i] : 84);
    if (n > 0xffffffff) throw new Error('Invalid Base85 group: value exceeds 32 bits');
    const bytes = [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
    out.push(...bytes.slice(0, partial ? digits.length - 1 : 4));
  };

  for (let i = 0; i < cleaned.length; i++) {
    const c = cleaned[i];
    if (c === 'z') {
      if (group.length > 0) throw new Error("Invalid Base85: 'z' inside a partial group");
      out.push(0, 0, 0, 0);
      continue;
    }
    if (c < '!' || c > 'u') throw new Error(`Invalid Base85 character: ${c}`);
    group.push(c.charCodeAt(0) - 33);
    if (group.length === 5) {
      flush(group, false);
      group = [];
    }
  }
  if (group.length === 1) throw new Error('Truncated Base85 group');
  if (group.length > 0) flush(group, true);

  return new TextDecoder().decode(new Uint8Array(out));
}

// ═══════════════════════════════════════════════════════════
// Hashing via Web Crypto API (+ our MD5)
// ═══════════════════════════════════════════════════════════

export type HashAlgo = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512';
export type HashOutputFormat = 'hex-lower' | 'hex-upper' | 'base64';

export async function hashData(
  input: string,
  algo: HashAlgo,
  format: HashOutputFormat = 'hex-lower',
): Promise<string> {
  const bytes = encoder.encode(input);
  let digest: Uint8Array;
  if (algo === 'MD5') {
    digest = md5Bytes(bytes);
  } else {
    digest = new Uint8Array(await crypto.subtle.digest(algo, bytes));
  }
  if (format === 'base64') return btoa(bytesToBinaryString(digest));
  return bytesToHex(digest, format === 'hex-upper');
}

// ═══════════════════════════════════════════════════════════
// AES-256-GCM Encryption
//
// Wire format (current):  AES256:2:<base64(salt16 ‖ iv12 ‖ ciphertext+tag)>
// Legacy format (v1, still readable):  AES256:<base64(...)> with 100 000 PBKDF2 rounds
// ═══════════════════════════════════════════════════════════

export const AES_PREFIX = 'AES256';
export const AES_VERSION = 2;
export const AES_ITERATIONS = 600_000; // OWASP 2023 recommendation for PBKDF2-HMAC-SHA256
const AES_LEGACY_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function aesEncrypt(input: string, password: string): Promise<string> {
  if (!password) throw new Error('A password is required for AES-256-GCM');
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt, AES_ITERATIONS);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(input)),
  );
  const payload = new Uint8Array(salt.length + iv.length + ciphertext.length);
  payload.set(salt, 0);
  payload.set(iv, salt.length);
  payload.set(ciphertext, salt.length + iv.length);
  return `${AES_PREFIX}:${AES_VERSION}:${btoa(bytesToBinaryString(payload))}`;
}

export async function aesDecrypt(input: string, password: string): Promise<string> {
  if (!password) throw new Error('A password is required for AES-256-GCM');

  const trimmed = input.trim();
  let iterations = AES_LEGACY_ITERATIONS;
  let body = trimmed;
  if (trimmed.startsWith(`${AES_PREFIX}:`)) {
    body = trimmed.slice(AES_PREFIX.length + 1);
    const versionMatch = body.match(/^(\d+):/);
    if (versionMatch) {
      const version = Number(versionMatch[1]);
      if (version !== AES_VERSION) throw new Error(`Unsupported AES payload version: ${version}`);
      iterations = AES_ITERATIONS;
      body = body.slice(versionMatch[0].length);
    }
  }

  let payload: Uint8Array;
  try {
    payload = binaryStringToBytes(atob(body.replace(/\s+/g, '')));
  } catch {
    throw new Error('Invalid AES payload: expected base64 data');
  }
  if (payload.length < SALT_BYTES + IV_BYTES + TAG_BYTES) {
    throw new Error('Invalid AES payload: too short to contain salt, IV and authentication tag');
  }

  const salt = payload.slice(0, SALT_BYTES);
  const iv = payload.slice(SALT_BYTES, SALT_BYTES + IV_BYTES);
  const ciphertext = payload.slice(SALT_BYTES + IV_BYTES);
  const key = await deriveKey(password, salt, iterations);
  try {
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error('Decryption failed: wrong password or corrupted payload');
  }
}

// ═══════════════════════════════════════════════════════════
// XOR Cipher
// ═══════════════════════════════════════════════════════════

export function xorEncryptDecrypt(input: string, key: string, outputHex = true): string {
  if (!key) throw new Error('XOR key cannot be empty');
  const inBytes = encoder.encode(input);
  const keyBytes = encoder.encode(key);
  const out = new Uint8Array(inBytes.length);
  for (let i = 0; i < inBytes.length; i++) out[i] = inBytes[i] ^ keyBytes[i % keyBytes.length];
  return outputHex ? bytesToHex(out) : new TextDecoder().decode(out);
}

/** Encrypt text to a hex payload. */
export function xorEncrypt(input: string, key: string): string {
  return xorEncryptDecrypt(input, key, true);
}

/** Decrypt a hex payload produced by {@link xorEncrypt}. */
export function xorDecrypt(input: string, key: string): string {
  if (!key) throw new Error('XOR key cannot be empty');
  const bytes = hexToBytes(input);
  const keyBytes = encoder.encode(key);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ keyBytes[i % keyBytes.length];
  return new TextDecoder().decode(out);
}

// ═══════════════════════════════════════════════════════════
// JWT Decode
// ═══════════════════════════════════════════════════════════

export function jwtDecode(token: string): { header: string; payload: string } | { error: string } {
  const parts = token.trim().split('.');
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
  if (Number.isNaN(d.getTime())) throw new Error('Invalid epoch timestamp');
  return `${d.toISOString()}\n${d.toUTCString()}\n${d.toLocaleString()}`;
}

export function humanToEpoch(input: string): number {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date string');
  return Math.floor(d.getTime() / 1000);
}
