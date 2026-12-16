/**
 * Hex colour parsing and WCAG contrast, used to validate the colour fields
 * and warn when an icon's text would be hard to read at 16 pixels.
 */

/**
 * Accepts "#abc", "abc", "#aabbcc" or "AABBCC" (surrounding spaces are
 * ignored) and returns "#aabbcc", or null when the value is not a colour.
 *
 * @param {unknown} input
 * @returns {string | null}
 */
export function normalizeHex(input) {
  if (typeof input !== 'string') return null;
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input.trim());
  if (!match) return null;

  let hex = match[1].toLowerCase();
  if (hex.length === 3) hex = hex.replace(/./g, (ch) => ch + ch);
  return `#${hex}`;
}

/**
 * @param {string} hex
 * @returns {{ r: number, g: number, b: number }}
 */
export function hexToRgb(hex) {
  const value = normalizeHex(hex);
  if (!value) throw new Error(`Not a hex colour: ${hex}`);
  const n = Number.parseInt(value.slice(1), 16);
  return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff };
}

/**
 * WCAG 2 relative luminance, 0 (black) to 1 (white).
 *
 * @param {string} hex
 */
export function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const channel = (/** @type {number} */ v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * WCAG contrast ratio between two colours, from 1 to 21.
 *
 * @param {string} a
 * @param {string} b
 */
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Black or white, whichever reads better on `background`.
 *
 * @param {string} background
 * @returns {'#000000' | '#ffffff'}
 */
export function readableOn(background) {
  return contrastRatio(background, '#000000') >= contrastRatio(background, '#ffffff') ? '#000000' : '#ffffff';
}
