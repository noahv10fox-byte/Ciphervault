import { describe, expect, test } from 'bun:test';
import {
  adler32,
  charFrequency,
  crc32,
  entropyAnalysis,
  fromBase58,
  fromMorse,
  fromQuotedPrintable,
  generateUUIDv4,
  generateUUIDs,
  hexToHsl,
  hexToRgb,
  hmacData,
  loremIpsum,
  rgbToHex,
  shannonEntropy,
  simpleDiff,
  sqlFormat,
  toBase58,
  toCamelCase,
  toKebabCase,
  toMorse,
  toPascalCase,
  toQuotedPrintable,
  toSnakeCase,
  toTitleCase,
} from '../src/lib/advanced-tools';

describe('checksums', () => {
  test('CRC32 matches the reference values', () => {
    expect(crc32('')).toBe('00000000');
    expect(crc32('abc')).toBe('352441c2');
    expect(crc32('The quick brown fox jumps over the lazy dog')).toBe('414fa339');
  });

  test('Adler32 matches the reference values', () => {
    expect(adler32('')).toBe('00000001');
    expect(adler32('abc')).toBe('024d0127');
  });
});

describe('HMAC', () => {
  test('matches RFC 4231 test case 2', async () => {
    expect(await hmacData('what do ya want for nothing?', 'Jefe')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
  });

  test('refuses an empty key', async () => {
    await expect(hmacData('data', '')).rejects.toThrow(/key/i);
  });
});

describe('Base58', () => {
  test('round-trips including leading zero bytes', () => {
    for (const sample of ['', 'a', 'hello', 'the quick brown fox', '\0\0ab', 'ñandú']) {
      expect(fromBase58(toBase58(sample))).toBe(sample);
    }
  });

  test('matches the Bitcoin alphabet vectors', () => {
    expect(toBase58('')).toBe('');
    expect(toBase58('Hello World!')).toBe('2NEpo7TZRRrLZSi2U');
    expect(fromBase58('2NEpo7TZRRrLZSi2U')).toBe('Hello World!');
  });

  test('rejects characters outside the alphabet', () => {
    expect(() => fromBase58('0OIl')).toThrow(/Invalid Base58/i);
  });
});

describe('Morse', () => {
  test('round-trips and keeps word separators', () => {
    expect(toMorse('SOS')).toBe('... --- ...');
    expect(fromMorse(toMorse('KALI LINUX'))).toBe('KALI LINUX');
  });
});

describe('Quoted-Printable', () => {
  test('round-trips multilingual text and line breaks', () => {
    const samples = ['', 'hello', 'ñandú 日本語', 'line one\nline two', 'trailing space ', '='.repeat(100)];
    for (const sample of samples) {
      expect(fromQuotedPrintable(toQuotedPrintable(sample))).toBe(sample);
    }
  });

  test('keeps every line within the 76 character limit', () => {
    const encoded = toQuotedPrintable('x'.repeat(400));
    for (const line of encoded.split('\r\n')) expect(line.length).toBeLessThanOrEqual(76);
    expect(encoded).toContain('=\r\n');
  });

  test('rejects broken escapes', () => {
    expect(() => fromQuotedPrintable('bad=ZZ')).toThrow(/Invalid Quoted-Printable/i);
  });
});

describe('UUID', () => {
  test('produces valid v4 UUIDs', () => {
    const uuid = generateUUIDv4();
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const many = generateUUIDs(50).split('\n');
    expect(new Set(many).size).toBe(50);
  });

  test('clamps the requested count', () => {
    expect(generateUUIDs(0).split('\n')).toHaveLength(1);
    expect(generateUUIDs(-5).split('\n')).toHaveLength(1);
    expect(generateUUIDs(1000).split('\n')).toHaveLength(1000);
  });
});

describe('case converters', () => {
  test('handles acronyms and separators', () => {
    expect(toSnakeCase('myHTTPServer')).toBe('my_http_server');
    expect(toSnakeCase('some words-here')).toBe('some_words_here');
    expect(toKebabCase('myHTTPServer')).toBe('my-http-server');
    expect(toCamelCase('my_http_server')).toBe('myHttpServer');
    expect(toPascalCase('my-http-server')).toBe('MyHttpServer');
  });

  test('keeps apostrophes inside words', () => {
    expect(toTitleCase("don't panic")).toBe("Don't Panic");
    expect(toTitleCase('the QUICK brown fox')).toBe('The Quick Brown Fox');
  });
});

describe('colour converter', () => {
  test('converts hex, short hex and rgb', () => {
    expect(hexToRgb('#ff0044')).toBe('rgb(255, 0, 68)');
    expect(hexToRgb('#f04')).toBe('rgb(255, 0, 68)');
    expect(rgbToHex('rgb(255, 0, 68)')).toBe('#ff0044');
    expect(rgbToHex('rgba(255,0,68,0.5)')).toBe('#ff0044');
  });

  test('computes HSL and validates ranges', () => {
    expect(hexToHsl('#ff0000')).toBe('hsl(0, 100%, 50%)');
    expect(hexToHsl('#00ff00')).toBe('hsl(120, 100%, 50%)');
    expect(() => hexToRgb('#12345')).toThrow(/Invalid hex/i);
    expect(() => rgbToHex('rgb(300,0,0)')).toThrow(/between 0 and 255/i);
  });
});

describe('entropy', () => {
  test('handles empty input without NaN', () => {
    expect(shannonEntropy('')).toBe(0);
    expect(charFrequency('')).toEqual([]);
    expect(entropyAnalysis('')).toMatch(/Empty input/i);
  });

  test('reports frequency and entropy', () => {
    expect(charFrequency('aab')).toEqual([
      { char: 'a', count: 2, pct: (2 / 3) * 100 },
      { char: 'b', count: 1, pct: (1 / 3) * 100 },
    ]);
    expect(shannonEntropy('aaaa')).toBe(0);
    expect(shannonEntropy('abcd')).toBeCloseTo(2, 10);
    expect(entropyAnalysis('aaaa')).toContain('LOW');
  });
});

describe('diff', () => {
  test('finds inserted, removed and unchanged lines', () => {
    const result = simpleDiff('a\nb\nc', 'a\nB\nc\nd');
    expect(result).toContain('  a');
    expect(result).toContain('- b');
    expect(result).toContain('+ B');
    expect(result).toContain('  c');
    expect(result).toContain('+ d');
  });

  test('keeps common lines when a line is inserted at the top', () => {
    const result = simpleDiff('one\ntwo\nthree', 'zero\none\ntwo\nthree');
    expect(result.split('\n').filter(l => l.startsWith('  '))).toHaveLength(3);
    expect(result).toContain('+ zero');
  });
});

describe('SQL formatter', () => {
  test('breaks clauses and uppercases keywords', () => {
    const formatted = sqlFormat('select id, name from users where id = 1 order by name desc');
    expect(formatted).toContain('SELECT');
    expect(formatted).toContain('\nFROM');
    expect(formatted).toContain('\nWHERE');
    expect(formatted).toContain('ORDER BY');
  });

  test('never rewrites text inside strings or comments', () => {
    const formatted = sqlFormat("select 'from where', \"select\" from t -- where clause\nwhere x = 1");
    expect(formatted).toContain("'from where'");
    expect(formatted).toContain('"select"');
    expect(formatted).toContain('-- where clause');
  });
});

describe('lorem ipsum', () => {
  test('generates the requested shape without runaway counts', () => {
    expect(loremIpsum(2, 5).split('\n\n')).toHaveLength(2);
    expect(loremIpsum(0, 0).split('\n\n')).toHaveLength(1);
    expect(loremIpsum(9999, 9999).split('\n\n')).toHaveLength(20);
  });
});
