import { DEFAULT_DESIGN, bindColorFields, readDesign, updateControls, writeDesign } from './ui/form.js';
import { initTheme } from './ui/theme.js';

initTheme(/** @type {HTMLButtonElement | null} */ (document.getElementById('theme-toggle')));

const form = /** @type {HTMLFormElement} */ (document.getElementById('design-form'));

/** @type {import('./ui/form.js').Design} */
let design = { ...DEFAULT_DESIGN };

function update() {
  design = readDesign(form, design);
  updateControls(form, design);
}

bindColorFields(form, update);
form.addEventListener('input', update);
form.addEventListener('change', update);
form.addEventListener('submit', (event) => event.preventDefault());

document.getElementById('reset-design')?.addEventListener('click', () => {
  writeDesign(form, DEFAULT_DESIGN);
  update();
});

writeDesign(form, DEFAULT_DESIGN);
update();
