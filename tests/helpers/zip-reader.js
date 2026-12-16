/**
 * Independent ZIP reader used only by the tests. It walks the archive the
 * way an extractor does (end record -> central directory -> local headers)
 * and checks that every structure agrees with the others.
 */

import { crc32 } from '../../js/lib/crc32.js';

/**
 * @param {Uint8Array} bytes
 */
export function readZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();

  const eocd = bytes.length - 22;
  if (view.getUint32(eocd, true) !== 0x06054b50) throw new Error('No end of central directory record');

  const end = {
    disk: view.getUint16(eocd + 4, true),
    centralDisk: view.getUint16(eocd + 6, true),
    entriesOnDisk: view.getUint16(eocd + 8, true),
    entries: view.getUint16(eocd + 10, true),
    centralSize: view.getUint32(eocd + 12, true),
    centralOffset: view.getUint32(eocd + 16, true),
    commentLength: view.getUint16(eocd + 20, true),
  };

  const files = [];
  let pos = end.centralOffset;

  for (let i = 0; i < end.entries; i++) {
    if (view.getUint32(pos, true) !== 0x02014b50) throw new Error(`Bad central header at ${pos}`);

    const central = {
      madeBy: view.getUint16(pos + 4, true),
      needed: view.getUint16(pos + 6, true),
      flags: view.getUint16(pos + 8, true),
      method: view.getUint16(pos + 10, true),
      time: view.getUint16(pos + 12, true),
      date: view.getUint16(pos + 14, true),
      crc: view.getUint32(pos + 16, true),
      compressedSize: view.getUint32(pos + 20, true),
      size: view.getUint32(pos + 24, true),
      nameLength: view.getUint16(pos + 28, true),
      extraLength: view.getUint16(pos + 30, true),
      commentLength: view.getUint16(pos + 32, true),
      offset: view.getUint32(pos + 42, true),
    };
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + central.nameLength));
    pos += 46 + central.nameLength + central.extraLength + central.commentLength;

    const lh = central.offset;
    if (view.getUint32(lh, true) !== 0x04034b50) throw new Error(`Bad local header for ${name}`);

    const local = {
      needed: view.getUint16(lh + 4, true),
      flags: view.getUint16(lh + 6, true),
      method: view.getUint16(lh + 8, true),
      time: view.getUint16(lh + 10, true),
      date: view.getUint16(lh + 12, true),
      crc: view.getUint32(lh + 14, true),
      compressedSize: view.getUint32(lh + 18, true),
      size: view.getUint32(lh + 22, true),
      nameLength: view.getUint16(lh + 26, true),
      extraLength: view.getUint16(lh + 28, true),
    };
    const localName = decoder.decode(bytes.subarray(lh + 30, lh + 30 + local.nameLength));
    const dataStart = lh + 30 + local.nameLength + local.extraLength;
    const data = bytes.subarray(dataStart, dataStart + local.compressedSize);

    files.push({ name, localName, central, local, data, dataStart, crcOk: crc32(data) === central.crc });
  }

  if (pos !== end.centralOffset + end.centralSize) {
    throw new Error('Central directory size does not match its contents');
  }

  return { end, files };
}
