/**
 * CRC-32 (IEEE 802.3, reflected polynomial 0xEDB88320), the checksum used
 * by ZIP and PNG. Table driven, one byte at a time, which is plenty fast
 * for a handful of icon files.
 */

const TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

/**
 * Computes the CRC-32 of `bytes`. Pass a previous result as `previous` to
 * continue a running checksum over data that arrives in pieces:
 * `crc32(b, crc32(a)) === crc32(concat(a, b))`.
 *
 * @param {Uint8Array} bytes
 * @param {number} [previous]
 * @returns {number} unsigned 32-bit checksum
 */
export function crc32(bytes, previous = 0) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError('crc32 expects a Uint8Array');
  }

  let crc = (previous ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    crc = TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
