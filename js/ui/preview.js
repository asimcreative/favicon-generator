/**
 * Renders every icon size from the masters and shows them: the strip of
 * real pixel sizes and the two browser tab mock-ups.
 */

import { PNG_ICONS } from '../lib/sizes.js';
import { el } from './dom.js';
import { drawMaster, makeCanvas, paint, resize } from './render.js';

/**
 * @typedef {object} RenderedIcon
 * @property {import('../lib/sizes.js').PngIcon} icon
 * @property {HTMLCanvasElement} canvas  Exactly icon.size pixels square.
 */

/**
 * @param {import('./form.js').Design} design
 * @param {import('./render.js').Source | null} source
 * @param {number} masterSize
 * @returns {{ master: HTMLCanvasElement, icons: RenderedIcon[] }}
 */
export function renderSet(design, source, masterSize) {
  const master = drawMaster(design, source, masterSize);
  /** @type {HTMLCanvasElement | null} */
  let solid = null;

  const icons = PNG_ICONS.map((icon) => {
    if (icon.solid) solid ??= drawMaster(design, source, masterSize, { solid: true });
    return { icon, canvas: resize(icon.solid && solid ? solid : master, icon.size) };
  });

  return { master, icons };
}

/** Largest on-screen size in the strip; bigger icons are shown scaled down. */
const STRIP_MAX = 64;

/**
 * @param {HTMLElement} list
 * @param {RenderedIcon[]} icons
 */
export function renderStrip(list, icons) {
  if (list.children.length !== icons.length) {
    list.replaceChildren(
      ...icons.map(({ icon }) => {
        const display = Math.min(icon.size, STRIP_MAX);
        const canvas = makeCanvas(icon.size);
        canvas.style.width = `${display}px`;
        canvas.style.height = `${display}px`;
        canvas.setAttribute('aria-hidden', 'true');
        // iOS rounds the Apple touch icon itself; show it the same way.
        if (icon.solid) canvas.className = 'ios-mask';
        const label = icon.solid ? `${icon.size} px, iOS` : `${icon.size} px`;
        const note = icon.size > STRIP_MAX ? ` (shown at ${display} px)` : '';
        return el('li', { title: `${icon.file}: ${icon.use}${note}` }, canvas, el('span', { text: label }));
      }),
    );
  }

  icons.forEach(({ canvas }, i) => {
    const target = /** @type {HTMLCanvasElement} */ (list.children[i].querySelector('canvas'));
    paint(target, canvas);
  });
}

/**
 * @param {RenderedIcon[]} icons
 * @param {string} title
 */
export function renderTabs(icons, title) {
  // Use the 32 px icon on high-density screens, as browsers do.
  const want = window.devicePixelRatio >= 1.5 ? 32 : 16;
  const match = icons.find(({ icon }) => icon.size === want && !icon.solid);
  if (!match) return;
  const src = match.canvas.toDataURL('image/png');

  document.querySelectorAll('.tab-mock').forEach((tab) => {
    /** @type {HTMLImageElement} */ (tab.querySelector('.tab-icon')).src = src;
    /** @type {HTMLElement} */ (tab.querySelector('.tab-title')).textContent = title;
  });
}
