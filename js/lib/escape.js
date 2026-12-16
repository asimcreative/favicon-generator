/**
 * HTML escaping for values placed in the copy-ready link tags.
 */

const ATTR_MAP = /** @type {Record<string, string>} */ ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

/**
 * Escapes a value for use inside a double- or single-quoted attribute.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeAttr(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => ATTR_MAP[ch]);
}
