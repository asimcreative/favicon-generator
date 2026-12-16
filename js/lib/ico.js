/**
 * Writes a Windows ICO container whose images are stored as PNG files.
 * PNG-in-ICO has been supported since Windows Vista and by every current
 * browser, and keeps each size crisp and small.
 *
 * Layout:
 *   ICONDIR        6 bytes   reserved (0), type (1 = icon), image count
 *   ICONDIRENTRY  16 bytes   per image, see below
 *   image data              the PNG files, back to back
 *
 * ICONDIRENTRY:
 *   0  u8   width   (0 means 256)
 *   1  u8   height  (0 means 256)
 *   2  u8   palette colour count (0 = no palette)
 *   3  u8   reserved (0)
 *   4  u16  colour planes (1)
 *   6  u16  bits per pixel (32)
 *   8  u32  size of the image data in bytes
 *  12  u32  offset of the image data from the start of the file
 */

import { readPngInfo } from './png.js';

export const ICO_HEADER_SIZE = 6;
export const ICO_ENTRY_SIZE = 16;
export const ICO_MAX_SIZE = 256;

/**
 * @param {Uint8Array[]} pngs  One PNG per size. Each must be square-ish
 *   and at most 256 x 256; sizes are read from the PNG header.
 * @returns {Uint8Array}
 */
export function createIco(pngs) {
  if (!Array.isArray(pngs) || pngs.length === 0) {
    throw new Error('An ICO file needs at least one image');
  }
  if (pngs.length > 0xffff) throw new Error('Too many images for one ICO file');

  const seen = new Set();
  const images = pngs.map((png, i) => {
    const { width, height } = readPngInfo(png);
    if (width > ICO_MAX_SIZE || height > ICO_MAX_SIZE) {
      throw new Error(`Image ${i + 1} is ${width}x${height}; ICO images can be at most 256x256`);
    }
    const key = `${width}x${height}`;
    if (seen.has(key)) throw new Error(`Two images are ${key}; each ICO size must be unique`);
    seen.add(key);
    return { png, width, height };
  });

  const dataStart = ICO_HEADER_SIZE + ICO_ENTRY_SIZE * images.length;
  const total = images.reduce((sum, image) => sum + image.png.length, dataStart);

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);

  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, images.length, true);

  let offset = dataStart;
  images.forEach((image, i) => {
    const entry = ICO_HEADER_SIZE + ICO_ENTRY_SIZE * i;
    view.setUint8(entry, image.width >= ICO_MAX_SIZE ? 0 : image.width);
    view.setUint8(entry + 1, image.height >= ICO_MAX_SIZE ? 0 : image.height);
    view.setUint8(entry + 2, 0); // no palette
    view.setUint8(entry + 3, 0); // reserved
    view.setUint16(entry + 4, 1, true); // colour planes
    view.setUint16(entry + 6, 32, true); // bits per pixel
    view.setUint32(entry + 8, image.png.length, true);
    view.setUint32(entry + 12, offset, true);

    out.set(image.png, offset);
    offset += image.png.length;
  });

  return out;
}
