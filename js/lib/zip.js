/**
 * Minimal ZIP writer. Files are stored without compression (method 0,
 * "STORE"): PNG and ICO data is already compressed, so deflating it again
 * would save next to nothing. No ZIP64, so the archive and every file must
 * stay under 4 GiB and 65,535 entries, far beyond any favicon set.
 *
 * Layout (APPNOTE.TXT, sections 4.3.7, 4.3.12 and 4.3.16):
 *   [local file header + name + data] x N
 *   [central directory header + name] x N
 *   [end of central directory record]
 */

import { crc32 } from './crc32.js';

const LOCAL_HEADER_SIG = 0x04034b50;
const CENTRAL_HEADER_SIG = 0x02014b50;
const END_OF_CENTRAL_SIG = 0x06054b50;

const LOCAL_HEADER_SIZE = 30;
const CENTRAL_HEADER_SIZE = 46;
const END_OF_CENTRAL_SIZE = 22;

/** Version 1.0: enough for stored files without encryption. */
const VERSION_NEEDED = 10;
/** Version made by: 2.0, MS-DOS attribute compatibility (upper byte 0). */
const VERSION_MADE_BY = 20;
/** General purpose flag bit 11: the file name is UTF-8. */
const FLAG_UTF8 = 0x0800;

const MAX_UINT32 = 0xffffffff;
const MAX_ENTRIES = 0xffff;

/**
 * @typedef {object} ZipEntry
 * @property {string} name  Path inside the archive, forward slashes.
 * @property {Uint8Array | string} data  Strings are written as UTF-8.
 */

/**
 * Packs a JavaScript Date into MS-DOS date and time fields (local time,
 * two-second resolution). Dates before 1980 are clamped to 1980-01-01,
 * the earliest the format can hold.
 *
 * @param {Date} date
 * @returns {{ time: number, date: number }}
 */
export function dosDateTime(date) {
  let year = date.getFullYear();
  let month = date.getMonth() + 1;
  let day = date.getDate();
  let hours = date.getHours();
  let minutes = date.getMinutes();
  let seconds = date.getSeconds();

  if (year < 1980) {
    year = 1980;
    month = 1;
    day = 1;
    hours = 0;
    minutes = 0;
    seconds = 0;
  } else if (year > 2107) {
    year = 2107;
  }

  return {
    time: (hours << 11) | (minutes << 5) | (seconds >> 1),
    date: ((year - 1980) << 9) | (month << 5) | day,
  };
}

/**
 * Rejects names that would be unsafe or ambiguous when extracted.
 *
 * @param {string} name
 */
function assertSafeName(name) {
  if (typeof name !== 'string' || name.length === 0) {
    throw new TypeError('Every zip entry needs a non-empty name');
  }
  if (name.includes('\\')) {
    throw new Error(`Use forward slashes in zip entry names: ${name}`);
  }
  if (name.startsWith('/') || /^[a-z]:/i.test(name)) {
    throw new Error(`Zip entry names must be relative: ${name}`);
  }
  if (name.split('/').some((part) => part === '..')) {
    throw new Error(`Zip entry names must not contain "..": ${name}`);
  }
  if (name.includes('\0')) {
    throw new Error('Zip entry names must not contain NUL characters');
  }
}

/**
 * Builds a ZIP archive in memory.
 *
 * @param {ZipEntry[]} entries
 * @param {{ date?: Date }} [options]  Modification time for every entry.
 * @returns {Uint8Array}
 */
export function createZip(entries, options = {}) {
  if (!Array.isArray(entries)) throw new TypeError('createZip expects an array of entries');
  if (entries.length > MAX_ENTRIES) throw new Error('Too many files for a zip without ZIP64');

  const encoder = new TextEncoder();
  const stamp = dosDateTime(options.date ?? new Date());
  const seen = new Set();

  const files = entries.map((entry) => {
    assertSafeName(entry.name);
    if (seen.has(entry.name)) throw new Error(`Duplicate zip entry name: ${entry.name}`);
    seen.add(entry.name);

    const name = encoder.encode(entry.name);
    if (name.length > 0xffff) throw new Error(`Zip entry name is too long: ${entry.name}`);

    let data;
    if (typeof entry.data === 'string') data = encoder.encode(entry.data);
    else if (entry.data instanceof Uint8Array) data = entry.data;
    else throw new TypeError(`Zip entry data must be a Uint8Array or string: ${entry.name}`);

    // Only flag UTF-8 when it matters, so plain ASCII archives stay
    // byte-for-byte what every old tool expects.
    const flags = /[^\x20-\x7e]/.test(entry.name) ? FLAG_UTF8 : 0;

    return { name, data, flags, crc: crc32(data), offset: 0 };
  });

  let localSize = 0;
  let centralSize = 0;
  for (const file of files) {
    file.offset = localSize;
    localSize += LOCAL_HEADER_SIZE + file.name.length + file.data.length;
    centralSize += CENTRAL_HEADER_SIZE + file.name.length;
  }

  const total = localSize + centralSize + END_OF_CENTRAL_SIZE;
  if (localSize > MAX_UINT32 || total > MAX_UINT32) {
    throw new Error('Archive is too large for a zip without ZIP64');
  }

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let pos = 0;

  for (const file of files) {
    view.setUint32(pos, LOCAL_HEADER_SIG, true);
    view.setUint16(pos + 4, VERSION_NEEDED, true);
    view.setUint16(pos + 6, file.flags, true);
    view.setUint16(pos + 8, 0, true); // method: stored
    view.setUint16(pos + 10, stamp.time, true);
    view.setUint16(pos + 12, stamp.date, true);
    view.setUint32(pos + 14, file.crc, true);
    view.setUint32(pos + 18, file.data.length, true); // compressed size
    view.setUint32(pos + 22, file.data.length, true); // uncompressed size
    view.setUint16(pos + 26, file.name.length, true);
    view.setUint16(pos + 28, 0, true); // extra field length
    pos += LOCAL_HEADER_SIZE;
    out.set(file.name, pos);
    pos += file.name.length;
    out.set(file.data, pos);
    pos += file.data.length;
  }

  const centralOffset = pos;

  for (const file of files) {
    view.setUint32(pos, CENTRAL_HEADER_SIG, true);
    view.setUint16(pos + 4, VERSION_MADE_BY, true);
    view.setUint16(pos + 6, VERSION_NEEDED, true);
    view.setUint16(pos + 8, file.flags, true);
    view.setUint16(pos + 10, 0, true); // method: stored
    view.setUint16(pos + 12, stamp.time, true);
    view.setUint16(pos + 14, stamp.date, true);
    view.setUint32(pos + 16, file.crc, true);
    view.setUint32(pos + 20, file.data.length, true);
    view.setUint32(pos + 24, file.data.length, true);
    view.setUint16(pos + 28, file.name.length, true);
    view.setUint16(pos + 30, 0, true); // extra field length
    view.setUint16(pos + 32, 0, true); // comment length
    view.setUint16(pos + 34, 0, true); // disk number start
    view.setUint16(pos + 36, 0, true); // internal attributes
    view.setUint32(pos + 38, 0, true); // external attributes
    view.setUint32(pos + 42, file.offset, true);
    pos += CENTRAL_HEADER_SIZE;
    out.set(file.name, pos);
    pos += file.name.length;
  }

  view.setUint32(pos, END_OF_CENTRAL_SIG, true);
  view.setUint16(pos + 4, 0, true); // this disk
  view.setUint16(pos + 6, 0, true); // disk with the central directory
  view.setUint16(pos + 8, files.length, true); // entries on this disk
  view.setUint16(pos + 10, files.length, true); // entries in total
  view.setUint32(pos + 12, centralSize, true);
  view.setUint32(pos + 16, centralOffset, true);
  view.setUint16(pos + 20, 0, true); // comment length

  return out;
}
