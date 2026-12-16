/**
 * The files in a favicon set and what each one is for. The list follows
 * current browser and platform behaviour: an ICO for legacy requests to
 * /favicon.ico, small PNGs for tabs, the Apple touch icon and the two
 * sizes Chrome expects in a web app manifest.
 */

/**
 * @typedef {object} PngIcon
 * @property {string} file
 * @property {number} size   Width and height in pixels.
 * @property {string} use    Short description shown next to the file.
 * @property {boolean} [solid]  Always drawn as an opaque square, because
 *   the platform applies its own mask and fills transparency with black.
 */

/** @type {readonly PngIcon[]} */
export const PNG_ICONS = Object.freeze([
  { file: 'favicon-16x16.png', size: 16, use: 'Browser tabs and bookmarks' },
  { file: 'favicon-32x32.png', size: 32, use: 'High-density tabs and the taskbar' },
  { file: 'favicon-48x48.png', size: 48, use: 'Windows site tiles and search results' },
  { file: 'apple-touch-icon.png', size: 180, use: 'iPhone and iPad home screen', solid: true },
  { file: 'android-chrome-192x192.png', size: 192, use: 'Android home screen (manifest)' },
  { file: 'android-chrome-512x512.png', size: 512, use: 'Install prompt and splash screen (manifest)' },
]);

/** Sizes packed into favicon.ico, smallest first. */
export const ICO_SIZES = Object.freeze([16, 32, 48]);

export const ICO_FILE = 'favicon.ico';
export const MANIFEST_FILE = 'site.webmanifest';
export const SNIPPET_FILE = 'favicon-tags.html';

/** Manifest icon sizes, which must also be in PNG_ICONS. */
export const MANIFEST_SIZES = Object.freeze([192, 512]);

/**
 * @param {number} size
 * @returns {PngIcon | undefined}
 */
export function iconForSize(size) {
  return PNG_ICONS.find((icon) => icon.size === size && !icon.solid);
}

/** Largest size the set needs, which is what the master image is drawn at. */
export const MASTER_SIZE = Math.max(...PNG_ICONS.map((icon) => icon.size));
