/**
 * Just enough PNG parsing to read the image size from the IHDR chunk, so
 * the ICO writer can fill in its directory without trusting the caller.
 */

export const PNG_SIGNATURE = Object.freeze([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * @param {Uint8Array} bytes
 * @returns {boolean} true when the bytes start with the 8-byte PNG signature
 */
export function isPng(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < PNG_SIGNATURE.length) return false;
  return PNG_SIGNATURE.every((byte, i) => bytes[i] === byte);
}

/**
 * Reads width, height, bit depth and colour type from the IHDR chunk,
 * which the PNG spec requires to come first, right after the signature.
 *
 * @param {Uint8Array} bytes
 * @returns {{ width: number, height: number, bitDepth: number, colorType: number }}
 */
export function readPngInfo(bytes) {
  if (!isPng(bytes)) throw new Error('Not a PNG file');
  if (bytes.length < 33) throw new Error('PNG file is truncated');

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const length = view.getUint32(8);
  const type = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (type !== 'IHDR' || length !== 13) throw new Error('PNG is missing its IHDR chunk');

  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width === 0 || height === 0) throw new Error('PNG has a zero width or height');

  return { width, height, bitDepth: bytes[24], colorType: bytes[25] };
}
