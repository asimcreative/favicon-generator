import { contrastRatio } from './lib/color.js';
import { createZip } from './lib/zip.js';
import { MASTER_SIZE } from './lib/sizes.js';
import { formatBytes } from './lib/text.js';
import { copyText, debounce, downloadFile, showToast } from './ui/dom.js';
import { encodeImages, renderFileList } from './ui/export.js';
import { DEFAULT_DESIGN, bindColorFields, readDesign, updateControls, writeDesign } from './ui/form.js';
import { renderSet, renderStrip, renderTabs } from './ui/preview.js';
import { paint } from './ui/render.js';
import { bindImageInput, loadImageFile } from './ui/source.js';
import { initTheme } from './ui/theme.js';
import { linkTags, manifestJson } from './lib/head.js';
import { displayName, followBackground, readHead, textFiles, trackEdits } from './ui/head-form.js';

initTheme(/** @type {HTMLButtonElement | null} */ (document.getElementById('theme-toggle')));

const form = /** @type {HTMLFormElement} */ (document.getElementById('design-form'));
const masterCanvas = /** @type {HTMLCanvasElement} */ (document.getElementById('master-canvas'));
const note = /** @type {HTMLElement} */ (document.getElementById('design-note'));
const announcer = /** @type {HTMLElement} */ (document.getElementById('announcer'));
const imageInfo = /** @type {HTMLElement} */ (document.getElementById('image-info'));
const sizeStrip = /** @type {HTMLElement} */ (document.getElementById('size-strip'));
const fileList = /** @type {HTMLElement} */ (document.getElementById('file-list'));
const zipButton = /** @type {HTMLButtonElement} */ (document.getElementById('download-zip'));
const headForm = /** @type {HTMLFormElement} */ (document.getElementById('head-form'));
const tagsCode = /** @type {HTMLElement} */ (document.querySelector('#tags-code code'));
const manifestCode = /** @type {HTMLElement} */ (document.querySelector('#manifest-code code'));

/** @type {import('./ui/source.js').LoadedImage | null} */
let source = null;

/** @type {import('./ui/form.js').Design} */
let design = { ...DEFAULT_DESIGN };

let frame = 0;

/** @type {import('./ui/export.js').OutputFile[]} */
let imageFiles = [];
/** @type {import('./lib/head.js').HeadOptions} */
let head = {};
/** @type {import('./ui/preview.js').RenderedIcon[]} */
let lastIcons = [];
/** Increases on every render so slow encodes for old designs are dropped. */
let generation = 0;

const encode = debounce(async (/** @type {import('./ui/preview.js').RenderedIcon[]} */ icons, /** @type {number} */ gen) => {
  try {
    const images = await encodeImages(icons);
    if (gen !== generation) return;
    imageFiles = images;
    showFiles();
  } catch (error) {
    if (gen !== generation) return;
    showToast(error instanceof Error ? error.message : 'Could not create the files', 'bad');
  }
}, 180);

/** Every file in the set: images first, then the manifest and tags. */
function allFiles() {
  return [...imageFiles, ...textFiles(head)];
}

function showFiles() {
  zipButton.disabled = imageFiles.length === 0;
  if (imageFiles.length) renderFileList(fileList, allFiles(), saveFile);
}

/** Packs the whole set into favicon-set.zip (stored, not compressed). */
function saveZip() {
  const set = allFiles();
  if (!imageFiles.length) return;
  try {
    const zip = createZip(set.map((file) => ({ name: file.name, data: file.bytes })));
    downloadFile(zip, 'favicon-set.zip', 'application/zip');
    showToast(`Zip with ${set.length} files is downloading`);
    announce(`Downloading favicon-set.zip with ${set.length} files.`);
  } catch (error) {
    showToast(error instanceof Error ? error.message : 'Could not build the zip', 'bad');
  }
}

/** Re-reads the site details and refreshes everything that uses them. */
function updateHead() {
  head = readHead(headForm);
  tagsCode.textContent = linkTags(head);
  manifestCode.textContent = manifestJson(head);
  if (lastIcons.length) renderTabs(lastIcons, displayName(head));
  showFiles();
}

/** @param {import('./ui/export.js').OutputFile} file */
function saveFile(file) {
  downloadFile(file.bytes, file.name, file.type);
  announce(`Downloading ${file.name}.`);
}

/** Redraws at most once per animation frame while sliders move. */
function scheduleRender() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(render);
}

function render() {
  const { master, icons } = renderSet(design, source, MASTER_SIZE);
  paint(masterCanvas, master);
  renderStrip(sizeStrip, icons);
  lastIcons = icons;
  renderTabs(icons, displayName(head));
  generation += 1;
  fileList.setAttribute('aria-busy', 'true');
  encode(icons, generation);
  masterCanvas.setAttribute('aria-label', describe());
  note.textContent = designNote();
}

/** Text alternative for the preview canvas. */
function describe() {
  const shape = design.shape === 'rounded' ? 'rounded square' : design.shape;
  const background = design.transparent ? 'transparent background' : `${design.bgColor} background`;
  if (design.mode === 'image') {
    return source ? `Favicon preview: ${source.name} on a ${shape}, ${background}` : `Favicon preview: no image chosen yet`;
  }
  return design.text
    ? `Favicon preview: "${design.text}" in ${design.textColor} on a ${shape}, ${background}`
    : `Favicon preview: empty ${shape}, ${background}`;
}

/** Hints shown under the form, read out politely by screen readers. */
function designNote() {
  if (design.mode === 'image') {
    if (!source) return 'Choose, drop or paste an image to start.';
    if (!source.vector && Math.min(source.width, source.height) < 180) {
      return `This image is ${source.width} x ${source.height} px. Larger icons will look soft; 512 px or more is best.`;
    }
    return '';
  }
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
  followBackground(headForm, design.bgColor);
  updateHead();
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

/** @param {string} message */
function announce(message) {
  announcer.textContent = '';
  requestAnimationFrame(() => {
    announcer.textContent = message;
  });
}

/** @param {import('./ui/source.js').LoadedImage | null} next */
function setSource(next) {
  if (source && source !== next) URL.revokeObjectURL(source.url);
  source = next;

  imageInfo.hidden = !source;
  if (source) {
    /** @type {HTMLImageElement} */ (document.getElementById('image-thumb')).src = source.url;
    /** @type {HTMLElement} */ (document.getElementById('image-name')).textContent = source.name;
    /** @type {HTMLElement} */ (document.getElementById('image-meta')).textContent =
      source.vector
        ? `SVG, scales to any size, ${formatBytes(source.bytes)}`
        : `${source.width} x ${source.height} px, ${formatBytes(source.bytes)}`;
  }
}

bindImageInput({
  input: /** @type {HTMLInputElement} */ (document.getElementById('f-file')),
  zone: /** @type {HTMLElement} */ (document.getElementById('dropzone')),
  onFile: async (file) => {
    try {
      setSource(await loadImageFile(file));
      const imageMode = /** @type {HTMLInputElement} */ (form.querySelector('input[name="mode"][value="image"]'));
      imageMode.checked = true;
      update();
      announce(`Loaded ${file.name || 'image'}. The preview now uses it.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not load that image.';
      showToast(message, 'bad');
      announce(message);
    }
  },
});

document.getElementById('image-remove')?.addEventListener('click', () => {
  setSource(null);
  update();
  announce('Image removed.');
  /** @type {HTMLElement} */ (document.querySelector('.file-btn input')).focus();
});

bindColorFields(headForm, updateHead);
trackEdits(headForm);
headForm.addEventListener('input', updateHead);
headForm.addEventListener('change', updateHead);
headForm.addEventListener('submit', (event) => event.preventDefault());

/**
 * @param {string} id
 * @param {() => string} text
 * @param {string} what
 */
function bindCopy(id, text, what) {
  document.getElementById(id)?.addEventListener('click', async () => {
    const ok = await copyText(text());
    showToast(ok ? `${what} copied` : 'Copy failed. Select the text and copy it manually.', ok ? 'ok' : 'bad');
    announce(ok ? `${what} copied to the clipboard.` : 'Copy failed.');
  });
}

zipButton.addEventListener('click', saveZip);

bindCopy('copy-tags', () => linkTags(head), 'Tags');
bindCopy('copy-manifest', () => manifestJson(head), 'Manifest');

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
// Draw once right away so the preview is ready even if frames are paused.
render();
