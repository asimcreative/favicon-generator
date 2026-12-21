/**
 * Reads and writes the design form, keeps colour swatches and hex fields
 * in step, and shows only the controls that apply to the current choices.
 */

import { normalizeHex } from '../lib/color.js';
import { clamp, SHAPES } from '../lib/geometry.js';
import { FONTS, WEIGHTS, clampText } from '../lib/text.js';

/**
 * @typedef {object} Design
 * @property {'text' | 'image'} mode
 * @property {string} text
 * @property {string} font
 * @property {number} weight
 * @property {string} textColor
 * @property {string} bgColor
 * @property {boolean} transparent
 * @property {string} shape
 * @property {number} roundness
 * @property {number} padding
 * @property {'contain' | 'cover'} fit
 */

/** @type {Readonly<Design>} */
export const DEFAULT_DESIGN = Object.freeze({
  mode: 'text',
  text: 'A',
  font: 'sans',
  weight: 800,
  textColor: '#02130d',
  bgColor: '#00dca0',
  transparent: false,
  shape: 'rounded',
  roundness: 22,
  padding: 12,
  fit: 'contain',
});

/**
 * @param {HTMLFormElement} form
 * @param {string} name
 */
function radioValue(form, name) {
  const checked = /** @type {HTMLInputElement | null} */ (form.querySelector(`input[name="${name}"]:checked`));
  return checked ? checked.value : '';
}

/**
 * Current design, with every value validated. An invalid hex colour keeps
 * the last good value so the preview does not flash while typing.
 *
 * @param {HTMLFormElement} form
 * @param {Design} previous
 * @returns {Design}
 */
export function readDesign(form, previous) {
  const data = new FormData(form);
  const mode = radioValue(form, 'mode') === 'image' ? 'image' : 'text';
  const font = String(data.get('font'));
  const weight = Number(data.get('weight'));
  const shape = radioValue(form, 'shape');

  return {
    mode,
    text: clampText(String(data.get('text') ?? '')),
    font: Object.hasOwn(FONTS, font) ? font : DEFAULT_DESIGN.font,
    weight: WEIGHTS.includes(weight) ? weight : DEFAULT_DESIGN.weight,
    textColor: normalizeHex(String(data.get('textColor'))) ?? previous.textColor,
    bgColor: normalizeHex(String(data.get('bgColor'))) ?? previous.bgColor,
    transparent: data.get('transparent') === 'on',
    shape: SHAPES.includes(shape) ? shape : DEFAULT_DESIGN.shape,
    roundness: clamp(data.get('roundness'), 0, 50),
    padding: clamp(data.get('padding'), 0, 30),
    fit: radioValue(form, 'fit') === 'cover' ? 'cover' : 'contain',
  };
}

/**
 * @param {HTMLFormElement} form
 * @param {Design} design
 */
export function writeDesign(form, design) {
  const set = (/** @type {string} */ name, /** @type {string} */ value) => {
    const field = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (form.elements.namedItem(name));
    if (field && 'value' in field) field.value = value;
  };
  const check = (/** @type {string} */ name, /** @type {string} */ value) => {
    form.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
      /** @type {HTMLInputElement} */ (input).checked = /** @type {HTMLInputElement} */ (input).value === value;
    });
  };

  check('mode', design.mode);
  set('text', design.text);
  set('font', design.font);
  set('weight', String(design.weight));
  set('textColor', design.textColor);
  set('bgColor', design.bgColor);
  set('roundness', String(design.roundness));
  set('padding', String(design.padding));
  check('shape', design.shape);
  check('fit', design.fit);
  const transparent = /** @type {HTMLInputElement} */ (form.elements.namedItem('transparent'));
  transparent.checked = design.transparent;

  syncSwatches(form);
}

/**
 * Pairs each `.color-field` swatch with its hex text input.
 *
 * @param {HTMLFormElement} form
 * @param {() => void} onChange
 */
export function bindColorFields(form, onChange) {
  form.querySelectorAll('.color-field').forEach((wrap) => {
    const swatch = /** @type {HTMLInputElement} */ (wrap.querySelector('input[type="color"]'));
    const text = /** @type {HTMLInputElement} */ (wrap.querySelector('input[type="text"]'));

    swatch.addEventListener('input', () => {
      text.value = swatch.value;
      text.removeAttribute('aria-invalid');
      onChange();
    });

    text.addEventListener('input', () => {
      const hex = normalizeHex(text.value);
      if (hex) {
        swatch.value = hex;
        text.removeAttribute('aria-invalid');
      } else {
        text.setAttribute('aria-invalid', 'true');
      }
    });

    text.addEventListener('blur', () => {
      const hex = normalizeHex(text.value);
      text.value = hex ?? swatch.value;
      text.removeAttribute('aria-invalid');
      // The last valid colour came back without an input event, so say so.
      if (!hex) onChange();
    });
  });
}

/**
 * Copies each hex field into its swatch after values are set from code.
 *
 * @param {HTMLFormElement} form
 */
export function syncSwatches(form) {
  form.querySelectorAll('.color-field').forEach((wrap) => {
    const swatch = /** @type {HTMLInputElement} */ (wrap.querySelector('input[type="color"]'));
    const text = /** @type {HTMLInputElement} */ (wrap.querySelector('input[type="text"]'));
    const hex = normalizeHex(text.value);
    if (hex) swatch.value = hex;
    text.removeAttribute('aria-invalid');
  });
}

/**
 * Shows the controls that apply and updates the slider read-outs.
 *
 * @param {HTMLFormElement} form
 * @param {Design} design
 */
export function updateControls(form, design) {
  const byId = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));

  byId('text-controls').hidden = design.mode !== 'text';
  byId('image-controls').hidden = design.mode !== 'image';
  byId('roundness-field').hidden = design.shape !== 'rounded';
  byId('padding-out').textContent = `${design.padding}%`;
  byId('roundness-out').textContent = `${design.roundness}%`;

  const bgText = /** @type {HTMLInputElement} */ (form.elements.namedItem('bgColor'));
  const bgSwatch = /** @type {HTMLInputElement} */ (byId('f-bg-color-picker'));
  bgText.disabled = design.transparent;
  bgSwatch.disabled = design.transparent;
}
