/**
 * The site details form under the files: name, colours, display mode and
 * icon folder. The two colours follow the icon background until the
 * visitor edits them.
 */

import { normalizeHex } from '../lib/color.js';
import { DEFAULT_NAME, linkTags, manifestJson } from '../lib/head.js';
import { MANIFEST_FILE, SNIPPET_FILE } from '../lib/sizes.js';
import { syncSwatches } from './form.js';

const FOLLOW_FIELDS = ['themeColor', 'backgroundColor'];

/**
 * @param {HTMLFormElement} form
 * @returns {import('../lib/head.js').HeadOptions}
 */
export function readHead(form) {
  const data = new FormData(form);
  const text = (/** @type {string} */ name) => String(data.get(name) ?? '');
  return {
    name: text('name'),
    shortName: text('shortName'),
    themeColor: text('themeColor'),
    backgroundColor: text('backgroundColor'),
    display: text('display'),
    basePath: text('basePath'),
  };
}

/**
 * Marks a colour field as edited by the visitor so it stops following the
 * icon background.
 *
 * @param {HTMLFormElement} form
 */
export function trackEdits(form) {
  form.addEventListener('input', (event) => {
    const target = /** @type {HTMLInputElement} */ (event.target);
    const wrap = target.closest('.color-field');
    const text = /** @type {HTMLInputElement | null} */ (wrap?.querySelector('input[type="text"]') ?? null);
    if (text && FOLLOW_FIELDS.includes(text.name)) text.dataset.edited = 'true';
  });
}

/**
 * @param {HTMLFormElement} form
 * @param {string} color  The icon background.
 */
export function followBackground(form, color) {
  const hex = normalizeHex(color);
  if (!hex) return;
  for (const name of FOLLOW_FIELDS) {
    const field = /** @type {HTMLInputElement} */ (form.elements.namedItem(name));
    if (field.dataset.edited !== 'true') field.value = hex;
  }
  syncSwatches(form);
}

/**
 * @param {import('../lib/head.js').HeadOptions} options
 */
export function displayName(options) {
  return String(options.name ?? '').trim() || DEFAULT_NAME;
}

/**
 * The two text files of the set, ready for the file list and the zip.
 *
 * @param {import('../lib/head.js').HeadOptions} options
 * @returns {import('./export.js').OutputFile[]}
 */
export function textFiles(options) {
  const encoder = new TextEncoder();
  return [
    {
      name: MANIFEST_FILE,
      bytes: encoder.encode(manifestJson(options)),
      type: 'application/manifest+json',
      detail: 'Web app manifest with the 192 and 512 px icons',
    },
    {
      name: SNIPPET_FILE,
      bytes: encoder.encode(linkTags(options)),
      type: 'text/html',
      detail: 'The tags to paste into your page head',
    },
  ];
}
