/**
 * Turns the rendered canvases into files: PNG bytes from the browser's own
 * encoder, favicon.ico assembled from the small PNGs, and the text files.
 * Also draws the file list with a download button per file.
 */

import { createIco } from '../lib/ico.js';
import { ICO_FILE, ICO_SIZES } from '../lib/sizes.js';
import { formatBytes } from '../lib/text.js';
import { el, icon as svgIcon } from './dom.js';

/**
 * @typedef {object} OutputFile
 * @property {string} name
 * @property {Uint8Array} bytes
 * @property {string} type     MIME type for downloads.
 * @property {string} detail   Short description for the list.
 * @property {HTMLCanvasElement} [canvas]  Source canvas, used as thumbnail.
 */

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<Uint8Array>}
 */
export function canvasToPng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('This browser could not encode the PNG'));
        return;
      }
      blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
    }, 'image/png');
  });
}

/**
 * Encodes the image files of the set: every PNG plus favicon.ico.
 *
 * @param {import('./preview.js').RenderedIcon[]} icons
 * @returns {Promise<OutputFile[]>}
 */
export async function encodeImages(icons) {
  const pngs = await Promise.all(icons.map(({ canvas }) => canvasToPng(canvas)));

  /** @type {OutputFile[]} */
  const files = icons.map(({ icon, canvas }, i) => ({
    name: icon.file,
    bytes: pngs[i],
    type: 'image/png',
    detail: `${icon.size} x ${icon.size}, ${icon.use}`,
    canvas,
  }));

  const icoParts = ICO_SIZES.map((size) => {
    const index = icons.findIndex(({ icon }) => icon.size === size && !icon.solid);
    if (index < 0) throw new Error(`Missing ${size} px icon for favicon.ico`);
    return pngs[index];
  });

  const small = icons.find(({ icon }) => icon.size === 32 && !icon.solid);
  files.unshift({
    name: ICO_FILE,
    bytes: createIco(icoParts),
    type: 'image/x-icon',
    detail: `${ICO_SIZES.join(', ')} px in one file, for /favicon.ico requests`,
    canvas: small?.canvas,
  });

  return files;
}

/**
 * @param {HTMLElement} list
 * @param {OutputFile[]} files
 * @param {(file: OutputFile) => void} onDownload
 */
export function renderFileList(list, files, onDownload) {
  // Keep keyboard focus on the same button when the list is rebuilt.
  const active = document.activeElement;
  const focusedLabel = active && list.contains(active) ? active.getAttribute('aria-label') : null;

  list.replaceChildren(
    ...files.map((file) => {
      let thumb;
      if (file.canvas) {
        // Never upscale: the 16 px icon is shown at its real size.
        const side = Math.min(file.canvas.width, 32);
        const img = /** @type {HTMLImageElement} */ (el('img', { alt: '', width: side, height: side }));
        img.src = file.canvas.toDataURL('image/png');
        thumb = el('span', { class: 'file-thumb' }, img);
      } else {
        thumb = el('span', { class: 'file-thumb' }, svgIcon('code'));
      }

      return el(
        'li',
        { class: 'file-item' },
        thumb,
        el(
          'div',
          {},
          el('span', { class: 'file-name', text: file.name }),
          el('span', { class: 'file-meta', text: `${file.detail}. ${formatBytes(file.bytes.length)}` }),
        ),
        el(
          'button',
          {
            class: 'icon-btn',
            type: 'button',
            'aria-label': `Download ${file.name}`,
            title: `Download ${file.name}`,
            onclick: () => onDownload(file),
          },
          svgIcon('download'),
        ),
      );
    }),
  );

  if (focusedLabel) {
    /** @type {HTMLElement | null} */ (list.querySelector(`[aria-label="${CSS.escape(focusedLabel)}"]`))?.focus();
  }
  list.setAttribute('aria-busy', 'false');
}
