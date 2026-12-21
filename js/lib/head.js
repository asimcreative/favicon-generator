/**
 * Builds the site.webmanifest file and the <link> tags that point at the
 * icon set. Pure functions: no DOM, safe to unit test.
 */

import { escapeAttr } from './escape.js';
import { normalizeHex } from './color.js';
import { ICO_FILE, ICO_SIZES, MANIFEST_FILE, MANIFEST_SIZES, PNG_ICONS, iconForSize } from './sizes.js';

export const DISPLAY_MODES = Object.freeze(['standalone', 'minimal-ui', 'fullscreen', 'browser']);

/**
 * @typedef {object} HeadOptions
 * @property {string} [name]            Full app name.
 * @property {string} [shortName]       Name under the home screen icon.
 * @property {string} [themeColor]      Browser UI colour, #rrggbb.
 * @property {string} [backgroundColor] Splash screen colour, #rrggbb.
 * @property {string} [display]         One of DISPLAY_MODES.
 * @property {string} [basePath]        Where the files will live, e.g. "/" or "/icons/".
 */

export const DEFAULT_NAME = 'My Website';

/**
 * Turns whatever the visitor typed for the icon folder into a prefix that
 * ends in "/". Absolute URLs and "./" style relative paths are kept as they
 * are; a bare folder name is treated as a folder at the site root. Spaces,
 * "?" and "#" in a folder name are percent-encoded.
 *
 * @param {string | undefined} input
 * @returns {string}
 */
export function normalizeBasePath(input) {
  let path = String(input ?? '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/["'<>`]/g, '')
    .replace(/[\s?#]/g, (ch) => encodeURIComponent(ch));
  if (path === '') return '/';

  const url = /^([a-z][a-z0-9+.-]*:)?\/\//i.exec(path);
  if (url) {
    const head = url[0];
    path = head + path.slice(head.length).replace(/\/{2,}/g, '/');
  } else {
    path = path.replace(/\/{2,}/g, '/');
    if (!path.startsWith('/') && !path.startsWith('./') && !path.startsWith('../') && path !== '.' && path !== '..') {
      path = `/${path}`;
    }
  }

  return path.endsWith('/') ? path : `${path}/`;
}

/**
 * Fills in defaults and cleans each option.
 *
 * @param {HeadOptions} options
 */
function resolve(options = {}) {
  const name = String(options.name ?? '').trim() || DEFAULT_NAME;
  const shortName = String(options.shortName ?? '').trim() || name;
  const themeColor = normalizeHex(options.themeColor ?? '') ?? '#ffffff';
  const backgroundColor = normalizeHex(options.backgroundColor ?? '') ?? themeColor;
  const display = DISPLAY_MODES.includes(String(options.display)) ? String(options.display) : 'standalone';
  const basePath = normalizeBasePath(options.basePath);
  return { name, shortName, themeColor, backgroundColor, display, basePath };
}

/**
 * @param {HeadOptions} options
 * @returns {object} the manifest as a plain object
 */
export function buildManifest(options = {}) {
  const o = resolve(options);
  // Browsers resolve manifest icon URLs against the manifest's own URL, not
  // the page. The manifest sits in the icon folder, so a relative folder
  // such as "./icons/" must not be repeated inside it.
  const prefix = o.basePath.startsWith('.') ? '' : o.basePath;
  return {
    name: o.name,
    short_name: o.shortName,
    icons: MANIFEST_SIZES.map((size) => {
      const icon = iconForSize(size);
      if (!icon) throw new Error(`No PNG icon for manifest size ${size}`);
      return { src: prefix + icon.file, sizes: `${size}x${size}`, type: 'image/png' };
    }),
    theme_color: o.themeColor,
    background_color: o.backgroundColor,
    display: o.display,
  };
}

/**
 * @param {HeadOptions} options
 * @returns {string} pretty-printed JSON with a trailing newline
 */
export function manifestJson(options = {}) {
  return `${JSON.stringify(buildManifest(options), null, 2)}\n`;
}

/**
 * The tags to paste into <head>. Order: ICO first for old browsers and
 * crawlers, then the PNGs, the Apple icon, the manifest and theme colour.
 *
 * @param {HeadOptions} options
 * @returns {string}
 */
export function linkTags(options = {}) {
  const o = resolve(options);
  const href = (/** @type {string} */ file) => escapeAttr(o.basePath + file);
  const icoSizes = ICO_SIZES.map((size) => `${size}x${size}`).join(' ');
  const apple = PNG_ICONS.find((icon) => icon.solid);

  const lines = [`<link rel="icon" href="${href(ICO_FILE)}" sizes="${icoSizes}">`];

  for (const size of [32, 16]) {
    const icon = iconForSize(size);
    if (icon) lines.push(`<link rel="icon" type="image/png" sizes="${size}x${size}" href="${href(icon.file)}">`);
  }

  if (apple) {
    lines.push(`<link rel="apple-touch-icon" sizes="${apple.size}x${apple.size}" href="${href(apple.file)}">`);
  }

  lines.push(`<link rel="manifest" href="${href(MANIFEST_FILE)}">`);
  lines.push(`<meta name="theme-color" content="${escapeAttr(o.themeColor)}">`);

  return `${lines.join('\n')}\n`;
}
