/**
 * Layout maths for drawing an icon on a square canvas: corner radius per
 * shape, where an image goes, how big text can be and where its origin
 * sits so the glyphs are optically centred. No DOM here; the canvas code
 * passes in measured numbers.
 */

export const SHAPES = Object.freeze(['square', 'rounded', 'circle']);

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 */
export function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

/**
 * Corner radius in pixels for a square of `size`.
 *
 * @param {string} shape       'square' | 'rounded' | 'circle'
 * @param {number} size
 * @param {number} roundness   0 to 50, percent of the size (rounded only)
 */
export function shapeRadius(shape, size, roundness = 22) {
  if (shape === 'circle') return size / 2;
  if (shape === 'rounded') return (size * clamp(roundness, 0, 50)) / 100;
  return 0;
}

/**
 * Side of the area inside the padding.
 *
 * @param {number} size
 * @param {number} padding  0 to 40, percent of the size on each side
 */
export function innerSize(size, padding) {
  return size * (1 - (2 * clamp(padding, 0, 40)) / 100);
}

/**
 * Where to draw an image of `srcWidth` x `srcHeight` on a `size` square.
 * "contain" fits the whole image inside the padded area; "cover" fills the
 * padded area and lets the edges be clipped. Always centred.
 *
 * @param {number} srcWidth
 * @param {number} srcHeight
 * @param {number} size
 * @param {{ fit?: 'contain' | 'cover', padding?: number }} [options]
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function fitRect(srcWidth, srcHeight, size, options = {}) {
  if (!(srcWidth > 0) || !(srcHeight > 0)) throw new Error('Image has no size');
  const inner = innerSize(size, options.padding ?? 0);
  const scale =
    options.fit === 'cover'
      ? Math.max(inner / srcWidth, inner / srcHeight)
      : Math.min(inner / srcWidth, inner / srcHeight);
  const width = srcWidth * scale;
  const height = srcHeight * scale;
  return { x: (size - width) / 2, y: (size - height) / 2, width, height };
}

/**
 * @typedef {object} GlyphBox
 * Text metrics as reported by CanvasRenderingContext2D.measureText with
 * textAlign "left" and textBaseline "alphabetic".
 * @property {number} left     actualBoundingBoxLeft
 * @property {number} right    actualBoundingBoxRight
 * @property {number} ascent   actualBoundingBoxAscent
 * @property {number} descent  actualBoundingBoxDescent
 */

/**
 * Font size that makes the glyphs, measured at `referenceSize`, fill the
 * padded area without overflowing in either direction.
 *
 * @param {GlyphBox} box
 * @param {number} referenceSize  Font size the box was measured at.
 * @param {number} size           Canvas size.
 * @param {number} padding        Percent on each side.
 * @returns {number} 0 when there is nothing visible to draw
 */
export function fitFontSize(box, referenceSize, size, padding) {
  const width = box.left + box.right;
  const height = box.ascent + box.descent;
  if (!(width > 0) || !(height > 0)) return 0;
  const inner = innerSize(size, padding);
  return referenceSize * Math.min(inner / width, inner / height);
}

/**
 * Origin for fillText so the glyph box is centred on the canvas. `box` must
 * be measured at the font size that will be drawn.
 *
 * @param {GlyphBox} box
 * @param {number} size
 * @returns {{ x: number, y: number }}
 */
export function centeredTextOrigin(box, size) {
  return {
    x: size / 2 + (box.left - box.right) / 2,
    y: size / 2 + (box.ascent - box.descent) / 2,
  };
}

/**
 * @param {GlyphBox} box
 * @param {number} factor
 * @returns {GlyphBox}
 */
export function scaleBox(box, factor) {
  return {
    left: box.left * factor,
    right: box.right * factor,
    ascent: box.ascent * factor,
    descent: box.descent * factor,
  };
}

/**
 * Intermediate sizes for shrinking an image from `from` to `to` pixels by
 * halving, which keeps detail that a single big downscale would alias
 * away. The result ends with `to` and never repeats a size.
 *
 * @param {number} from
 * @param {number} to
 * @returns {number[]}
 */
export function downscaleSteps(from, to) {
  if (!(to > 0) || !(from > 0)) throw new Error('Sizes must be positive');
  const steps = [];
  let current = from;
  while (current / 2 >= to) {
    current = Math.round(current / 2);
    steps.push(current);
  }
  if (steps[steps.length - 1] !== to) steps.push(to);
  return steps;
}

/**
 * Padding to use for the content so it stays clear of the corners: a
 * circle or strongly rounded square cuts into the padded box, so a little
 * extra is added for those shapes. Image fills ("cover") ignore this.
 *
 * @param {string} shape
 * @param {number} roundness  0 to 50
 * @param {number} padding    Percent chosen by the visitor.
 */
export function contentPadding(shape, roundness, padding) {
  const base = clamp(padding, 0, 40);
  let extra = 0;
  if (shape === 'circle') extra = 8;
  else if (shape === 'rounded') extra = clamp(roundness, 0, 50) * 0.15;
  return Math.min(40, base + extra);
}
