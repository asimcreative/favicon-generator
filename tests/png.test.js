import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PNG_SIGNATURE, isPng, readPngInfo } from '../js/lib/png.js';
import { makePng } from './helpers/png.js';

test('recognises the PNG signature', () => {
  assert.equal(isPng(makePng(1, 1)), true);
  assert.equal(isPng(new Uint8Array(PNG_SIGNATURE)), true);
  assert.equal(isPng(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), false);
  assert.equal(isPng(new TextEncoder().encode('GIF89a-not-a-png')), false);
  assert.equal(isPng('\x89PNG\r\n\x1a\n'), false);
});

test('reads size and format from IHDR', () => {
  assert.deepEqual(readPngInfo(makePng(16, 16)), { width: 16, height: 16, bitDepth: 8, colorType: 6 });
  assert.deepEqual(readPngInfo(makePng(48, 32)), { width: 48, height: 32, bitDepth: 8, colorType: 6 });
  const big = readPngInfo(makePng(300, 2));
  assert.equal(big.width, 300);
  assert.equal(big.height, 2);
});

test('works on a PNG that sits inside a larger buffer', () => {
  const png = makePng(20, 10);
  const buffer = new Uint8Array(png.length + 7);
  buffer.set(png, 7);
  assert.deepEqual(readPngInfo(buffer.subarray(7)), { width: 20, height: 10, bitDepth: 8, colorType: 6 });
});

test('rejects non-PNG and truncated data', () => {
  assert.throws(() => readPngInfo(new Uint8Array(40)), /Not a PNG/);
  assert.throws(() => readPngInfo(makePng(4, 4).subarray(0, 20)), /truncated/);
  const broken = makePng(4, 4);
  broken[12] = 0x58; // corrupt the "IHDR" type
  assert.throws(() => readPngInfo(broken), /IHDR/);
});
