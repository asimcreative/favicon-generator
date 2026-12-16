import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICO_ENTRY_SIZE, ICO_HEADER_SIZE, createIco } from '../js/lib/ico.js';
import { PNG_SIGNATURE, readPngInfo } from '../js/lib/png.js';
import { makePng } from './helpers/png.js';

/** Parses an ICO directory with a plain DataView. */
function readDirectory(ico) {
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  const header = {
    reserved: view.getUint16(0, true),
    type: view.getUint16(2, true),
    count: view.getUint16(4, true),
  };
  const entries = [];
  for (let i = 0; i < header.count; i++) {
    const o = ICO_HEADER_SIZE + i * ICO_ENTRY_SIZE;
    entries.push({
      width: view.getUint8(o),
      height: view.getUint8(o + 1),
      colors: view.getUint8(o + 2),
      reserved: view.getUint8(o + 3),
      planes: view.getUint16(o + 4, true),
      bpp: view.getUint16(o + 6, true),
      size: view.getUint32(o + 8, true),
      offset: view.getUint32(o + 12, true),
    });
  }
  return { header, entries };
}

test('header: reserved 0, type 1 (icon), image count', () => {
  const ico = createIco([makePng(16, 16), makePng(32, 32), makePng(48, 48)]);
  const { header } = readDirectory(ico);
  assert.deepEqual(header, { reserved: 0, type: 1, count: 3 });
  assert.deepEqual([...ico.subarray(0, 6)], [0, 0, 1, 0, 3, 0]);
});

test('directory: one 16-byte entry per image with the right fields', () => {
  const pngs = [makePng(16, 16), makePng(32, 32), makePng(48, 48)];
  const ico = createIco(pngs);
  const { entries } = readDirectory(ico);

  assert.equal(entries.length, 3);
  entries.forEach((entry, i) => {
    const { width } = readPngInfo(pngs[i]);
    assert.equal(entry.width, width);
    assert.equal(entry.height, width);
    assert.equal(entry.colors, 0);
    assert.equal(entry.reserved, 0);
    assert.equal(entry.planes, 1);
    assert.equal(entry.bpp, 32);
    assert.equal(entry.size, pngs[i].length);
  });
});

test('image data starts right after the directory and is packed back to back', () => {
  const pngs = [makePng(16, 16), makePng(32, 32), makePng(48, 48)];
  const ico = createIco(pngs);
  const { entries } = readDirectory(ico);

  assert.equal(entries[0].offset, ICO_HEADER_SIZE + ICO_ENTRY_SIZE * 3);
  assert.equal(entries[1].offset, entries[0].offset + entries[0].size);
  assert.equal(entries[2].offset, entries[1].offset + entries[1].size);
  assert.equal(ico.length, entries[2].offset + entries[2].size);
});

test('every offset points at a PNG signature and the exact original bytes', () => {
  const pngs = [makePng(16, 16, [255, 0, 0, 255]), makePng(32, 32), makePng(48, 48, [0, 0, 0, 0])];
  const ico = createIco(pngs);
  const { entries } = readDirectory(ico);

  entries.forEach((entry, i) => {
    const slice = ico.subarray(entry.offset, entry.offset + entry.size);
    assert.deepEqual([...slice.subarray(0, 8)], [...PNG_SIGNATURE]);
    assert.deepEqual([...slice], [...pngs[i]]);
    assert.equal(readPngInfo(slice).width, entry.width);
  });
});

test('a 256 x 256 image is written as width and height 0', () => {
  const ico = createIco([makePng(256, 256), makePng(16, 16)]);
  const { entries } = readDirectory(ico);
  assert.equal(entries[0].width, 0);
  assert.equal(entries[0].height, 0);
  assert.equal(entries[1].width, 16);
});

test('single-image icons work', () => {
  const png = makePng(32, 32);
  const ico = createIco([png]);
  assert.equal(ico.length, 6 + 16 + png.length);
  assert.equal(readDirectory(ico).entries[0].offset, 22);
});

test('rejects empty input, non-PNG data, oversize and duplicate sizes', () => {
  assert.throws(() => createIco([]), /at least one/);
  assert.throws(() => createIco(), /at least one/);
  assert.throws(() => createIco([new Uint8Array(64)]), /Not a PNG/);
  assert.throws(() => createIco([makePng(512, 512)]), /at most 256x256/);
  assert.throws(() => createIco([makePng(32, 32), makePng(32, 32)]), /unique/);
});
