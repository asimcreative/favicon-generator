/**
 * Text helpers: grapheme-aware length limits (so a family emoji or a
 * flag counts as one character), font strings and byte formatting.
 */

/** Font choices offered in the editor. Emoji fonts are appended to all. */
export const FONTS = Object.freeze({
  sans: { label: 'Sans serif', stack: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
  serif: { label: 'Serif', stack: 'Georgia, "Times New Roman", Times, serif' },
  mono: { label: 'Monospace', stack: 'ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace' },
  rounded: { label: 'Rounded', stack: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Varela Round", system-ui, sans-serif' },
  condensed: { label: 'Condensed', stack: '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif' },
});

export const EMOJI_STACK = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Twemoji Mozilla"';

export const WEIGHTS = Object.freeze([400, 500, 600, 700, 800, 900]);

/** Most characters an icon can hold and still be legible at 16 pixels. */
export const MAX_TEXT_LENGTH = 3;

/**
 * Splits text into user-perceived characters.
 *
 * @param {string} text
 * @returns {string[]}
 */
export function graphemes(text) {
  const value = String(text ?? '');
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value), (s) => s.segment);
  }
  return Array.from(value);
}

/**
 * Trims surrounding whitespace, removes line breaks and keeps at most `max`
 * user-perceived characters.
 *
 * @param {string} text
 * @param {number} [max]
 */
export function clampText(text, max = MAX_TEXT_LENGTH) {
  const clean = String(text ?? '').replace(/[\r\n\t]+/g, ' ').trim();
  return graphemes(clean).slice(0, max).join('');
}

/**
 * CSS font shorthand for canvas.
 *
 * @param {string} fontKey   A key of FONTS; unknown keys use sans serif.
 * @param {number} weight
 * @param {number} px
 */
export function cssFont(fontKey, weight, px) {
  const font = Object.hasOwn(FONTS, fontKey) ? FONTS[/** @type {keyof typeof FONTS} */ (fontKey)] : FONTS.sans;
  const w = WEIGHTS.includes(Number(weight)) ? Number(weight) : 700;
  return `${w} ${Math.max(1, Math.round(px * 100) / 100)}px ${font.stack}, ${EMOJI_STACK}`;
}

/**
 * @param {number} bytes
 * @returns {string} e.g. "512 B", "1.4 KB", "2.1 MB"
 */
export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 1024) return `${n} B`;
  // 1048575 bytes is 1023.999 KB, which rounds to "1024.0": show it as MB instead.
  if (n < 1024 * 1024 && (n / 1024).toFixed(1) !== '1024.0') return `${(n / 1024).toFixed(1).replace(/\.0$/, '')} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}
