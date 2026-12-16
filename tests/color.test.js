import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio, hexToRgb, normalizeHex, readableOn, relativeLuminance } from '../js/lib/color.js';

test('normalizeHex accepts short and long forms, with or without #', () => {
  assert.equal(normalizeHex('#00DCA0'), '#00dca0');
  assert.equal(normalizeHex('00a67d'), '#00a67d');
  assert.equal(normalizeHex('#abc'), '#aabbcc');
  assert.equal(normalizeHex('  FFF '), '#ffffff');
});

test('normalizeHex rejects anything else', () => {
  for (const bad of ['', '#', '#12', '#1234', '#12345g', 'red', 'rgb(0,0,0)', '#00dca0ff', null, undefined, 42]) {
    assert.equal(normalizeHex(bad), null, String(bad));
  }
});

test('hexToRgb', () => {
  assert.deepEqual(hexToRgb('#030807'), { r: 3, g: 8, b: 7 });
  assert.deepEqual(hexToRgb('#00dca0'), { r: 0, g: 220, b: 160 });
  assert.throws(() => hexToRgb('nope'), /Not a hex colour/);
});

test('relative luminance endpoints', () => {
  assert.equal(relativeLuminance('#000000'), 0);
  assert.equal(relativeLuminance('#ffffff'), 1);
});

test('contrast ratio matches WCAG reference values', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#ffffff', '#000000'), 21);
  assert.equal(contrastRatio('#777777', '#777777'), 1);
  assert.equal(Math.round(contrastRatio('#767676', '#ffffff') * 100) / 100, 4.54);
});

test('readableOn picks black or white text', () => {
  assert.equal(readableOn('#ffffff'), '#000000');
  assert.equal(readableOn('#00dca0'), '#000000');
  assert.equal(readableOn('#030807'), '#ffffff');
  assert.equal(readableOn('#1a0dab'), '#ffffff');
});
