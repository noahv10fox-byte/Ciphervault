import { describe, expect, test } from 'bun:test';
import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';
import {
  AES_ITERATIONS,
  AES_VERSION,
  aesDecrypt,
  aesEncrypt,
  fromBase32,
  fromBase64,
  fromBase85,
  fromBinary,
  fromHex,
  fromROT13,
  fromUrlEncode,
  hashData,
  humanToEpoch,
  jwtDecode,
  md5,
  md5Bytes,
  toBase32,
  toBase64,
  toBase85,
  toBinary,
  toHex,
  toROT13,
  toUrlEncode,
  xorDecrypt,
  xorEncrypt,
} from '../src/lib/crypto-ops';
import { fromMorse, toMorse } from '../src/lib/advanced-tools';

const ROUNDTRIP_SAMPLES = [
  '',
  'a',
  'ab',
  'abc',
  'abcd',
  'abcde',
  'hello world',
  'The quick brown fox jumps over the lazy dog',
  'ñandú 日本語 🚀',
  'x'.repeat(1000),
];

describe('MD5', () => {
  // RFC 1321 test suite
  test.each([
    ['', 'd41d8cd98f00b204e9800998ecf8427e'],
    ['a', '0cc175b9c0f1b6a831c399e269772661'],
    ['abc', '900150983cd24fb0d6963f7d28e17f72'],
    ['message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
    ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
    ['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 'd174ab98d277d9f5a5611c2c9f419d9f'],
    ['The quick brown fox jumps over the lazy dog', '9e107d9d372bb6826bd81d3542a419d6'],
  ])('hashes %j', (input, expected) => {
    expect(md5(input)).toBe(expected);
  });

  test('handles block-boundary lengths', () => {
    // 55 bytes is the last length that fits in one block, 56 the first that needs two.
    expect(md5('a'.repeat(55))).toBe('ef1772b6dff9a122358552954ad0df65');
    expect(md5('a'.repeat(56))).toBe('3b0c8ac703f828b04c6c197006d17218');
    expect(md5('a'.repeat(64))).toBe('014842d480b571495a4a0363793f7367');
  });

  test('hashes UTF-8 bytes', () => {
    expect(md5('ñandú 日本語')).toBe('a86cc1eed546b31e640ac8cf25f2726a');
    expect(md5Bytes(new TextEncoder().encode('abc'))).toHaveLength(16);
  });
});

describe('hashData', () => {
  test('matches known digests in every output format', async () => {
    expect(await hashData('abc', 'SHA-1')).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(await hashData('abc', 'SHA-256')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(await hashData('abc', 'SHA-256', 'hex-upper')).toBe(
      'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD',
    );
    expect(await hashData('abc', 'MD5', 'base64')).toBe('kAFQmDzST7DWlj99KOF/cg==');
  });
});

describe('text codecs', () => {
  test('round-trips Base64, Base32, Base85, hex, binary and URL encoding', () => {
    for (const sample of ROUNDTRIP_SAMPLES) {
      expect(fromBase64(toBase64(sample))).toBe(sample);
      expect(fromBase64(toBase64(sample, true), true)).toBe(sample);
      expect(fromBase32(toBase32(sample))).toBe(sample);
      expect(fromBase85(toBase85(sample))).toBe(sample);
      expect(fromHex(toHex(sample))).toBe(sample);
      expect(fromBinary(toBinary(sample))).toBe(sample);
      expect(fromUrlEncode(toUrlEncode(sample))).toBe(sample);
      expect(fromROT13(toROT13(sample))).toBe(sample);
    }
  });

  test('produces the documented Base64 and Base85 forms', () => {
    expect(toBase64('hello')).toBe('aGVsbG8=');
    expect(toBase64('??>', true)).toBe('Pz8-');
    expect(toBase85('hello world')).toBe('<~BOu!rD]j7BEbo7~>');
    expect(toBase85('a')).toBe('<~@/~>');
    expect(toBase85('\0\0\0\0')).toBe('<~z~>');
    expect(toBase32('hello')).toBe('NBSWY3DP');
  });

  test('rejects malformed input instead of silently corrupting it', () => {
    expect(() => fromHex('abc')).toThrow(/even number/i);
    expect(() => fromHex('zz')).toThrow(/non-hexadecimal/i);
    expect(() => fromBinary('01010102')).toThrow(/0 and 1/);
    expect(() => fromBinary('010')).toThrow(/multiple of 8/);
    expect(() => fromBase64('!!!')).toThrow(/Invalid Base64/i);
    expect(() => fromBase85('<~uuuuu~>')).toThrow(/Invalid Base85/i);
    expect(() => fromBase85('<~!~>')).toThrow(/Truncated/i);
    expect(() => fromBase32('1')).toThrow(/Invalid Base32/i);
  });

  test('accepts whitespace inside encoded payloads', () => {
    expect(fromHex('68 65 6c 6c 6f\n')).toBe('hello');
    expect(fromBase64('aGVs\nbG8=')).toBe('hello');
  });
});

describe('morse', () => {
  test('round-trips words and punctuation', () => {
    expect(toMorse('SOS')).toBe('... --- ...');
    expect(fromMorse('... --- ...')).toBe('SOS');
    expect(fromMorse(toMorse('HELLO, WORLD!'))).toBe('HELLO, WORLD!');
    expect(fromMorse('.- / -...')).toBe('A B');
  });
});

describe('XOR', () => {
  test('decrypts its own hex output', () => {
    const encrypted = xorEncrypt('top secret', 'k3y');
    expect(encrypted).toMatch(/^[0-9a-f]+$/);
    expect(xorDecrypt(encrypted, 'k3y')).toBe('top secret');
  });

  test('requires a key and valid hex', () => {
    expect(() => xorEncrypt('data', '')).toThrow(/key/i);
    expect(() => xorDecrypt('zz', 'k')).toThrow(/hex/i);
  });
});

describe('AES-256-GCM', () => {
  test('round-trips and uses the versioned v2 format', async () => {
    const payload = await aesEncrypt('hola mundo ñ', 'correct horse');
    expect(payload.startsWith('AES256:2:')).toBe(true);
    expect(await aesDecrypt(payload, 'correct horse')).toBe('hola mundo ñ');
  });

  test('uses a fresh salt and IV for every encryption', async () => {
    const a = await aesEncrypt('same', 'pw');
    const b = await aesEncrypt('same', 'pw');
    expect(a).not.toBe(b);
  });

  test('rejects a wrong password and corrupted payloads', async () => {
    const payload = await aesEncrypt('secret', 'pw');
    await expect(aesDecrypt(payload, 'nope')).rejects.toThrow(/wrong password/i);
    await expect(aesDecrypt('AES256:2:AAAA', 'pw')).rejects.toThrow(/too short/i);
    await expect(aesDecrypt('AES256:9:AAAA', 'pw')).rejects.toThrow(/version/i);
    await expect(aesDecrypt('not base64 at all!', 'pw')).rejects.toThrow(/base64/i);
  });

  test('still decrypts legacy v1 payloads (100k PBKDF2 rounds)', async () => {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode('pw'),
      'PBKDF2',
      false,
      ['deriveKey'],
    );
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    );
    const ciphertext = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode('legacy data')),
    );
    const payload = new Uint8Array(16 + 12 + ciphertext.length);
    payload.set(salt, 0);
    payload.set(iv, 16);
    payload.set(ciphertext, 28);
    const encoded = 'AES256:' + btoa(String.fromCharCode(...payload));

    expect(await aesDecrypt(encoded, 'pw')).toBe('legacy data');
    expect(AES_ITERATIONS).toBe(600_000);
  });
});

describe('AES-256-GCM known-answer vectors and tampering', () => {
  const PASSWORD = 'correct horse battery staple';
  const PLAINTEXT = 'CipherVault known-answer vector';

  // Fixed salt (00..0f) and IV (10..1b), so the ciphertext is deterministic.
  // These payloads were produced with OpenSSL through Node's crypto module,
  // independently of the Web Crypto code under test.
  const V2_VECTOR =
    'AES256:2:AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaG097Da11jf4Wvtbt6KedG41/FfuK9RCz2eNGfom81jJzh7S11yGHIhBQ3vMLD79s';
  const V1_VECTOR =
    'AES256:AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaG3Tag54My0CV4oY7X1YNNkaQB6zhUl6B4FW12jN1v8EAzNZJ49vx+SQDekAKW65D';

  function splitPayload(payload: string): { version: number; bytes: Uint8Array } {
    if (!payload.startsWith('AES256:')) throw new Error('Not an AES payload');
    const versioned = payload.startsWith(`AES256:${AES_VERSION}:`);
    const body = versioned
      ? payload.slice(`AES256:${AES_VERSION}:`.length)
      : payload.slice('AES256:'.length);
    return { version: versioned ? AES_VERSION : 1, bytes: Uint8Array.from(atob(body), c => c.charCodeAt(0)) };
  }

  function encodePayload(version: number, bytes: Uint8Array): string {
    const body = btoa(String.fromCharCode(...bytes));
    return version === AES_VERSION ? `AES256:${AES_VERSION}:${body}` : `AES256:${body}`;
  }

  test('decrypts vectors produced outside this implementation', async () => {
    expect(await aesDecrypt(V2_VECTOR, PASSWORD)).toBe(PLAINTEXT);
    expect(await aesDecrypt(V1_VECTOR, PASSWORD)).toBe(PLAINTEXT);
    // 16-byte salt + 12-byte IV + ciphertext + 16-byte GCM tag.
    expect(splitPayload(V2_VECTOR).bytes.length).toBe(16 + 12 + PLAINTEXT.length + 16);
  });

  test('rejects the vectors with the wrong password', async () => {
    await expect(aesDecrypt(V2_VECTOR, 'wrong')).rejects.toThrow(/wrong password/i);
    await expect(aesDecrypt(V1_VECTOR, 'wrong')).rejects.toThrow(/wrong password/i);
  });

  test('rejects a single flipped bit anywhere in the authenticated payload', async () => {
    const { bytes } = splitPayload(V2_VECTOR);
    const targets: Array<[string, number]> = [
      ['first salt byte', 0],
      ['last salt byte', 15],
      ['first IV byte', 16],
      ['last IV byte', 27],
      ['first ciphertext byte', 28],
      ['last ciphertext byte', bytes.length - 17],
      ['first tag byte', bytes.length - 16],
      ['last tag byte', bytes.length - 1],
    ];
    for (const [label, index] of targets) {
      const corrupted = bytes.slice();
      corrupted[index] ^= 0x01;
      try {
        await aesDecrypt(encodePayload(AES_VERSION, corrupted), PASSWORD);
        throw new Error(`tampered ${label} decrypted successfully`);
      } catch (error) {
        expect((error as Error).message).toMatch(/corrupted payload/i);
      }
    }
  });

  test('rejects truncated payloads instead of returning partial data', async () => {
    const { bytes } = splitPayload(V2_VECTOR);
    for (const length of [0, 27, 28, bytes.length - 17, bytes.length - 1]) {
      try {
        await aesDecrypt(encodePayload(AES_VERSION, bytes.slice(0, length)), PASSWORD);
        throw new Error(`truncated payload (${length} bytes) decrypted successfully`);
      } catch (error) {
        expect((error as Error).message).toMatch(/too short|corrupted payload/i);
      }
    }
  });

  test('rejects relabelling a payload with the other iteration count', async () => {
    // A v2 ciphertext must not decrypt when the header claims the legacy 100k rounds…
    await expect(
      aesDecrypt(`AES256:${V2_VECTOR.slice(`AES256:${AES_VERSION}:`.length)}`, PASSWORD),
    ).rejects.toThrow(/corrupted payload/i);
    // …and a legacy ciphertext must not decrypt when relabelled as v2.
    await expect(
      aesDecrypt(`AES256:${AES_VERSION}:${V1_VECTOR.slice('AES256:'.length)}`, PASSWORD),
    ).rejects.toThrow(/corrupted payload/i);
  });

  test('rejects unknown versions and malformed headers', async () => {
    await expect(aesDecrypt('AES256:3:AAAA', PASSWORD)).rejects.toThrow(/version/i);
    await expect(aesDecrypt('AES256:1:AAAA', PASSWORD)).rejects.toThrow(/version/i);
    await expect(aesDecrypt('AES256:2', PASSWORD)).rejects.toThrow(/base64|too short/i);
    await expect(aesDecrypt('AES256:2:', PASSWORD)).rejects.toThrow(/too short/i);
    await expect(aesDecrypt('AES256:', PASSWORD)).rejects.toThrow(/too short/i);
  });

  test('interoperates with an independent AES-GCM implementation', async () => {
    const payload = await aesEncrypt(PLAINTEXT, PASSWORD);
    const { version, bytes } = splitPayload(payload);
    expect(version).toBe(AES_VERSION);
    expect(bytes.length).toBe(16 + 12 + PLAINTEXT.length + 16);

    const key = pbkdf2Sync(PASSWORD, bytes.subarray(0, 16), AES_ITERATIONS, 32, 'sha256');
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(16, 28));
    decipher.setAuthTag(bytes.subarray(bytes.length - 16));
    const opened = Buffer.concat([
      decipher.update(bytes.subarray(28, bytes.length - 16)),
      decipher.final(),
    ]);
    expect(opened.toString('utf8')).toBe(PLAINTEXT);

    // The other direction: a payload assembled with Node decrypts through our code.
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const cipher = createCipheriv(
      'aes-256-gcm',
      pbkdf2Sync(PASSWORD, salt, AES_ITERATIONS, 32, 'sha256'),
      iv,
    );
    const ciphertext = Buffer.concat([cipher.update(PLAINTEXT, 'utf8'), cipher.final()]);
    const assembled = new Uint8Array(Buffer.concat([salt, iv, ciphertext, cipher.getAuthTag()]));
    expect(await aesDecrypt(encodePayload(AES_VERSION, assembled), PASSWORD)).toBe(PLAINTEXT);
  });

  test('migrates a legacy v1 payload to v2 without changing the plaintext', async () => {
    const recovered = await aesDecrypt(V1_VECTOR, PASSWORD);
    const migrated = await aesEncrypt(recovered, PASSWORD);
    expect(migrated.startsWith(`AES256:${AES_VERSION}:`)).toBe(true);
    expect(migrated).not.toBe(V1_VECTOR);
    expect(await aesDecrypt(migrated, PASSWORD)).toBe(PLAINTEXT);
  });
});

describe('misc', () => {
  test('decodes JWTs', () => {
    const token =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4ifQ.signature';
    const decoded = jwtDecode(token);
    expect('header' in decoded && decoded.header).toContain('"alg": "HS256"');
    expect('payload' in decoded && decoded.payload).toContain('"name": "John"');
    expect(jwtDecode('nope')).toEqual({ error: 'Invalid JWT: expected at least 2 segments' });
  });

  test('converts timestamps', () => {
    expect(humanToEpoch('1970-01-01T00:00:00Z')).toBe(0);
    expect(() => humanToEpoch('not a date')).toThrow(/Invalid date/i);
  });
});
