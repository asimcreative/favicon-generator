/**
 * Loads an image the visitor picks, drops or pastes. The file is read with
 * an object URL and decoded locally; it is never uploaded anywhere.
 */

import { formatBytes } from '../lib/text.js';

const MAX_BYTES = 25 * 1024 * 1024;
/** Size used for images that report no intrinsic size, and the short side of SVGs. */
const FALLBACK_SIZE = 512;

/**
 * @typedef {import('./render.js').Source & { name: string, bytes: number, url: string, vector: boolean }} LoadedImage
 */

/**
 * @param {File} file
 * @returns {Promise<LoadedImage>}
 */
export async function loadImageFile(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error(`${file.name || 'That file'} is not an image.`);
  }
  if (file.size > MAX_BYTES) {
    throw new Error(`${file.name} is ${formatBytes(file.size)}. Please use an image under ${formatBytes(MAX_BYTES)}.`);
  }

  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = 'async';
  image.src = url;

  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(`Could not read ${file.name || 'that image'}. Try a PNG, JPG or SVG.`);
  }

  const vector = file.type === 'image/svg+xml';
  let width = image.naturalWidth;
  let height = image.naturalHeight;
  if (!width || !height) {
    width = FALLBACK_SIZE;
    height = FALLBACK_SIZE;
  }
  if (vector) {
    // SVGs scale cleanly: only the aspect ratio matters, so report a size
    // large enough that nothing downstream treats them as low resolution.
    const scale = FALLBACK_SIZE / Math.min(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  return { image, width, height, name: file.name || 'Pasted image', bytes: file.size, url, vector };
}

/**
 * Wires the file input, drag and drop on the drop zone (and the whole
 * page, so a near miss still works) and paste.
 *
 * @param {{ input: HTMLInputElement, zone: HTMLElement, onFile: (file: File) => void }} options
 */
export function bindImageInput({ input, zone, onFile }) {
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) onFile(file);
    input.value = '';
  });

  const hasFiles = (/** @type {DragEvent} */ event) => Array.from(event.dataTransfer?.types ?? []).includes('Files');
  let depth = 0;

  document.addEventListener('dragenter', (event) => {
    if (!hasFiles(event)) return;
    depth += 1;
    zone.classList.add('is-over');
  });

  document.addEventListener('dragleave', (event) => {
    if (!hasFiles(event)) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) zone.classList.remove('is-over');
  });

  document.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  });

  document.addEventListener('drop', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    depth = 0;
    zone.classList.remove('is-over');
    const file = event.dataTransfer?.files?.[0];
    if (file) onFile(file);
  });

  document.addEventListener('paste', (event) => {
    const target = /** @type {HTMLElement | null} */ (event.target);
    // Leave normal text pasting in inputs alone.
    if (target && target.closest('input[type="text"], textarea')) return;
    const file = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (file) {
      event.preventDefault();
      onFile(file);
    }
  });
}
