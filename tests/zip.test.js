import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createZip, dosDateTime } from '../js/lib/zip.js';
import { crc32 } from '../js/lib/crc32.js';
import { readZip } from './helpers/zip-reader.js';

const FIXED_DATE = new Date(2026, 11, 16, 14, 30, 58); // local time

const sample = () => [
  { name: 'hello.txt', data: 'Hello, favicon!\n' },
  { name: 'icons/dot.bin', data: new Uint8Array([0, 1, 2, 3, 254, 255]) },
  { name: 'empty.txt', data: new Uint8Array(0) },
];

test('dosDateTime packs local date and time fields', () => {
  const { time, date } = dosDateTime(FIXED_DATE);
  assert.equal(time >> 11, 14);
  assert.equal((time >> 5) & 0x3f, 30);
  assert.equal((time & 0x1f) * 2, 58);
  assert.equal((date >> 9) + 1980, 2026);
  assert.equal((date >> 5) & 0x0f, 12);
  assert.equal(date & 0x1f, 16);
});

test('dosDateTime clamps dates before 1980', () => {
  assert.deepEqual(dosDateTime(new Date(1970, 0, 1)), { time: 0, date: (1 << 5) | 1 });
});

test('an empty archive is just the 22-byte end record', () => {
  const zip = createZip([], { date: FIXED_DATE });
  assert.equal(zip.length, 22);
  assert.deepEqual([...zip.subarray(0, 4)], [0x50, 0x4b, 0x05, 0x06]);
  assert.ok(zip.subarray(4).every((byte) => byte === 0));
});

test('starts with a local file header signature "PK\\x03\\x04"', () => {
  const zip = createZip(sample(), { date: FIXED_DATE });
  assert.deepEqual([...zip.subarray(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
});

test('exact byte layout of a single stored file', () => {
  const zip = createZip([{ name: 'a.txt', data: 'abc' }], { date: FIXED_DATE });
  const view = new DataView(zip.buffer);
  const { time, date } = dosDateTime(FIXED_DATE);

  // 30 + 5 name + 3 data, then 46 + 5 name, then 22.
  assert.equal(zip.length, 38 + 51 + 22);

  // Local header
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(4, true), 10);
  assert.equal(view.getUint16(6, true), 0);
  assert.equal(view.getUint16(8, true), 0, 'method is STORE');
  assert.equal(view.getUint16(10, true), time);
  assert.equal(view.getUint16(12, true), date);
  assert.equal(view.getUint32(14, true), 0x352441c2, 'CRC-32 of "abc"');
  assert.equal(view.getUint32(18, true), 3);
  assert.equal(view.getUint32(22, true), 3);
  assert.equal(view.getUint16(26, true), 5);
  assert.equal(view.getUint16(28, true), 0);
  assert.equal(new TextDecoder().decode(zip.subarray(30, 35)), 'a.txt');
  assert.equal(new TextDecoder().decode(zip.subarray(35, 38)), 'abc');

  // Central directory header
  const c = 38;
  assert.equal(view.getUint32(c, true), 0x02014b50);
  assert.equal(view.getUint16(c + 4, true), 20);
  assert.equal(view.getUint16(c + 6, true), 10);
  assert.equal(view.getUint16(c + 10, true), 0);
  assert.equal(view.getUint32(c + 16, true), 0x352441c2);
  assert.equal(view.getUint32(c + 20, true), 3);
  assert.equal(view.getUint32(c + 24, true), 3);
  assert.equal(view.getUint16(c + 28, true), 5);
  assert.equal(view.getUint32(c + 42, true), 0, 'local header offset');
  assert.equal(new TextDecoder().decode(zip.subarray(c + 46, c + 51)), 'a.txt');

  // End of central directory
  const e = c + 51;
  assert.equal(view.getUint32(e, true), 0x06054b50);
  assert.equal(view.getUint16(e + 8, true), 1);
  assert.equal(view.getUint16(e + 10, true), 1);
  assert.equal(view.getUint32(e + 12, true), 51, 'central directory size');
  assert.equal(view.getUint32(e + 16, true), 38, 'central directory offset');
  assert.equal(view.getUint16(e + 20, true), 0);
});

test('central directory, local headers and data agree for every file', () => {
  const entries = sample();
  const zip = createZip(entries, { date: FIXED_DATE });
  const { end, files } = readZip(zip);

  assert.equal(end.entries, entries.length);
  assert.equal(end.entriesOnDisk, entries.length);
  assert.equal(end.centralOffset + end.centralSize + 22, zip.length);

  const encoder = new TextEncoder();
  files.forEach((file, i) => {
    const expected = typeof entries[i].data === 'string' ? encoder.encode(entries[i].data) : entries[i].data;
    assert.equal(file.name, entries[i].name);
    assert.equal(file.localName, entries[i].name);
    assert.equal(file.central.method, 0);
    assert.equal(file.local.method, 0);
    assert.equal(file.central.crc, file.local.crc);
    assert.equal(file.central.crc, crc32(expected));
    assert.equal(file.central.size, expected.length);
    assert.equal(file.central.compressedSize, expected.length);
    assert.equal(file.local.size, expected.length);
    assert.ok(file.crcOk);
    assert.deepEqual([...file.data], [...expected]);
  });
});

test('sets the UTF-8 flag only for non-ASCII names', () => {
  const zip = createZip(
    [
      { name: 'plain.txt', data: 'x' },
      { name: 'café-☕.txt', data: 'y' },
    ],
    { date: FIXED_DATE },
  );
  const { files } = readZip(zip);
  assert.equal(files[0].central.flags, 0);
  assert.equal(files[1].central.flags, 0x0800);
  assert.equal(files[1].local.flags, 0x0800);
  assert.equal(files[1].name, 'café-☕.txt');
});

test('rejects unsafe, duplicate and invalid entries', () => {
  assert.throws(() => createZip([{ name: '', data: 'x' }]), TypeError);
  assert.throws(() => createZip([{ name: '/etc/passwd', data: 'x' }]), /relative/);
  assert.throws(() => createZip([{ name: 'C:/x.txt', data: 'x' }]), /relative/);
  assert.throws(() => createZip([{ name: '../up.txt', data: 'x' }]), /\.\./);
  assert.throws(() => createZip([{ name: 'a\\b.txt', data: 'x' }]), /forward slashes/);
  assert.throws(
    () => createZip([{ name: 'a.txt', data: 'x' }, { name: 'a.txt', data: 'y' }]),
    /Duplicate/,
  );
  assert.throws(() => createZip([{ name: 'n.txt', data: 42 }]), TypeError);
  assert.throws(() => createZip('nope'), TypeError);
});

/** Finds a command line tool that can extract zip files, if any. */
function findExtractor() {
  const tryRun = (cmd, args) => {
    try {
      return execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
    } catch {
      return null;
    }
  };
  if (tryRun('unzip', ['-v']) !== null) return (zipPath, dir) => execFileSync('unzip', ['-q', zipPath, '-d', dir]);
  const tar = tryRun('tar', ['--version']);
  if (tar && /bsdtar|libarchive/i.test(tar)) return (zipPath, dir) => execFileSync('tar', ['-xf', zipPath, '-C', dir]);
  return null;
}

const extract = findExtractor();

test('extracts with a real zip tool', { skip: extract ? false : 'no unzip or bsdtar available' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'favicon-zip-'));
  try {
    const entries = sample();
    const zipPath = join(dir, 'set.zip');
    writeFileSync(zipPath, createZip(entries));
    const out = join(dir, 'out');
    mkdirSync(out);
    extract(zipPath, out);

    assert.equal(readFileSync(join(out, 'hello.txt'), 'utf8'), 'Hello, favicon!\n');
    assert.deepEqual([...readFileSync(join(out, 'icons', 'dot.bin'))], [0, 1, 2, 3, 254, 255]);
    assert.equal(readFileSync(join(out, 'empty.txt')).length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
