import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32 } from '../js/lib/crc32.js';

const ascii = (text) => new TextEncoder().encode(text);

test('matches the standard check value for "123456789"', () => {
  assert.equal(crc32(ascii('123456789')), 0xcbf43926);
});

test('known vectors', () => {
  assert.equal(crc32(new Uint8Array(0)), 0);
  assert.equal(crc32(ascii('a')), 0xe8b7be43);
  assert.equal(crc32(ascii('abc')), 0x352441c2);
  assert.equal(crc32(ascii('The quick brown fox jumps over the lazy dog')), 0x414fa339);
  assert.equal(crc32(new Uint8Array(32)), 0x190a55ad);
  assert.equal(crc32(new Uint8Array(32).fill(0xff)), 0xff6cab0b);
});

test('PNG IEND chunk checksum', () => {
  // The CRC of a PNG chunk covers the type and data; IEND has no data.
  assert.equal(crc32(ascii('IEND')), 0xae426082);
});

test('always returns an unsigned 32-bit integer', () => {
  for (const text of ['', 'x', 'favicon', 'z'.repeat(1000)]) {
    const value = crc32(ascii(text));
    assert.ok(Number.isInteger(value) && value >= 0 && value <= 0xffffffff);
  }
});

test('can be continued across chunks', () => {
  const whole = ascii('favicon.ico and friends');
  const first = whole.subarray(0, 7);
  const rest = whole.subarray(7);
  assert.equal(crc32(rest, crc32(first)), crc32(whole));
});

test('rejects non-byte input', () => {
  assert.throws(() => crc32('123456789'), TypeError);
  assert.throws(() => crc32([1, 2, 3]), TypeError);
});
