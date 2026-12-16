/**
 * Canvas drawing. One master image is drawn at the largest size, then
 * every smaller icon is made from it by repeated halving, which keeps
 * edges smooth without the shimmer of a single large downscale.
 */

import { centeredTextOrigin, contentPadding, downscaleSteps, fitFontSize, fitRect, scaleBox, shapeRadius } from '../lib/geometry.js';
import { cssFont } from '../lib/text.js';

const REFERENCE_FONT_SIZE = 200;

/**
 * @typedef {object} Source
 * @property {CanvasImageSource} image
 * @property {number} width
 * @property {number} height
 */

/**
 * @param {number} size
 * @returns {HTMLCanvasElement}
 */
export function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

/**
 * @param {HTMLCanvasElement} canvas
 */
function context(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available in this browser');
  return ctx;
}

/**
 * Adds a rounded square path, with a fallback for browsers that lack
 * CanvasRenderingContext2D.roundRect.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} size
 * @param {number} radius
 */
function shapePath(ctx, size, radius) {
  ctx.beginPath();
  if (radius <= 0) {
    ctx.rect(0, 0, size, size);
  } else if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(0, 0, size, size, radius);
  } else {
    const r = Math.min(radius, size / 2);
    ctx.moveTo(r, 0);
    ctx.arcTo(size, 0, size, size, r);
    ctx.arcTo(size, size, 0, size, r);
    ctx.arcTo(0, size, 0, 0, r);
    ctx.arcTo(0, 0, size, 0, r);
    ctx.closePath();
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('./form.js').Design} design
 * @param {number} size
 */
function drawText(ctx, design, size) {
  if (!design.text) return;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = cssFont(design.font, design.weight, REFERENCE_FONT_SIZE);
  const m = ctx.measureText(design.text);
  const box = {
    left: m.actualBoundingBoxLeft,
    right: m.actualBoundingBoxRight,
    ascent: m.actualBoundingBoxAscent,
    descent: m.actualBoundingBoxDescent,
  };

  const padding = contentPadding(design.shape, design.roundness, design.padding);
  const fontSize = fitFontSize(box, REFERENCE_FONT_SIZE, size, padding);
  if (fontSize <= 0) return;

  const scaled = scaleBox(box, fontSize / REFERENCE_FONT_SIZE);
  const { x, y } = centeredTextOrigin(scaled, size);
  ctx.font = cssFont(design.font, design.weight, fontSize);
  ctx.fillStyle = design.textColor;
  ctx.fillText(design.text, x, y);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('./form.js').Design} design
 * @param {Source} source
 * @param {number} size
 */
function drawImage(ctx, design, source, size) {
  const padding = design.fit === 'cover' ? design.padding : contentPadding(design.shape, design.roundness, design.padding);
  const rect = fitRect(source.width, source.height, size, { fit: design.fit, padding });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source.image, rect.x, rect.y, rect.width, rect.height);
}

/**
 * Draws the full-size icon.
 *
 * @param {import('./form.js').Design} design
 * @param {Source | null} source  Required in image mode.
 * @param {number} size
 * @param {{ solid?: boolean }} [options]  Solid: opaque square, used for
 *   the Apple touch icon because iOS masks it and blackens transparency.
 * @returns {HTMLCanvasElement}
 */
export function drawMaster(design, source, size, options = {}) {
  const canvas = makeCanvas(size);
  const ctx = context(canvas);
  const radius = options.solid ? 0 : shapeRadius(design.shape, size, design.roundness);

  ctx.save();
  shapePath(ctx, size, radius);
  ctx.clip();

  if (options.solid || !design.transparent) {
    ctx.fillStyle = design.bgColor;
    ctx.fillRect(0, 0, size, size);
  }

  if (design.mode === 'image') {
    if (source) drawImage(ctx, design, source, size);
  } else {
    drawText(ctx, design, size);
  }

  ctx.restore();
  return canvas;
}

/**
 * Shrinks a square canvas to `size` in halving steps.
 *
 * @param {HTMLCanvasElement} master
 * @param {number} size
 * @returns {HTMLCanvasElement}
 */
export function resize(master, size) {
  if (master.width === size) return master;

  let current = master;
  for (const step of downscaleSteps(master.width, size)) {
    const next = makeCanvas(step);
    const ctx = context(next);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(current, 0, 0, step, step);
    current = next;
  }
  return current;
}

/**
 * Copies `from` into a visible canvas, scaling to fit.
 *
 * @param {HTMLCanvasElement} target
 * @param {HTMLCanvasElement} from
 */
export function paint(target, from) {
  const ctx = context(target);
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(from, 0, 0, target.width, target.height);
}
