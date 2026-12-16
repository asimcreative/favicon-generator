import { contrastRatio } from './lib/color.js';
import { MASTER_SIZE } from './lib/sizes.js';
import { DEFAULT_DESIGN, bindColorFields, readDesign, updateControls, writeDesign } from './ui/form.js';
import { drawMaster, paint } from './ui/render.js';
import { initTheme } from './ui/theme.js';

initTheme(/** @type {HTMLButtonElement | null} */ (document.getElementById('theme-toggle')));

const form = /** @type {HTMLFormElement} */ (document.getElementById('design-form'));
const masterCanvas = /** @type {HTMLCanvasElement} */ (document.getElementById('master-canvas'));
const note = /** @type {HTMLElement} */ (document.getElementById('design-note'));

/** @type {import('./ui/form.js').Design} */
let design = { ...DEFAULT_DESIGN };

let frame = 0;

/** Redraws at most once per animation frame while sliders move. */
function scheduleRender() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(render);
}

function render() {
  const master = drawMaster(design, null, MASTER_SIZE);
  paint(masterCanvas, master);
  masterCanvas.setAttribute('aria-label', describe());
  note.textContent = designNote();
}

/** Text alternative for the preview canvas. */
function describe() {
  const shape = design.shape === 'rounded' ? 'rounded square' : design.shape;
  const background = design.transparent ? 'transparent background' : `${design.bgColor} background`;
  return design.text
    ? `Favicon preview: "${design.text}" in ${design.textColor} on a ${shape}, ${background}`
    : `Favicon preview: empty ${shape}, ${background}`;
}

/** Hints shown under the form, read out politely by screen readers. */
function designNote() {
  if (!design.text) return 'Type a letter or pick an emoji to see it on the icon.';
  if (!design.transparent) {
    const ratio = contrastRatio(design.textColor, design.bgColor);
    if (ratio < 3) return `Low contrast (${ratio.toFixed(1)}:1). Letters may be hard to read at 16 pixels.`;
  }
  return '';
}

function update() {
  design = readDesign(form, design);
  updateControls(form, design);
  scheduleRender();
}

bindColorFields(form, update);
form.addEventListener('input', update);
form.addEventListener('change', update);
form.addEventListener('submit', (event) => event.preventDefault());

form.querySelectorAll('[data-pick]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = /** @type {HTMLInputElement} */ (form.elements.namedItem('text'));
    input.value = /** @type {HTMLElement} */ (button).dataset.pick ?? '';
    update();
  });
});

document.getElementById('reset-design')?.addEventListener('click', () => {
  writeDesign(form, DEFAULT_DESIGN);
  update();
});

document.querySelectorAll('input[name="stage"]').forEach((input) => {
  input.addEventListener('change', () => {
    const stage = /** @type {HTMLElement} */ (document.getElementById('stage'));
    stage.dataset.bg = /** @type {HTMLInputElement} */ (input).value;
  });
});

writeDesign(form, DEFAULT_DESIGN);
update();
