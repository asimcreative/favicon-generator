import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMOJI_STACK, FONTS, clampText, cssFont, formatBytes, graphemes } from '../js/lib/text.js';

test('graphemes keeps emoji sequences together', () => {
  assert.deepEqual(graphemes('AB'), ['A', 'B']);
  assert.equal(graphemes('👨‍👩‍👧‍👦').length, 1, 'family emoji (ZWJ sequence)');
  assert.equal(graphemes('🇵🇰').length, 1, 'flag (regional indicators)');
  assert.equal(graphemes('👍🏽').length, 1, 'skin tone modifier');
  assert.equal(graphemes('é').length, 1, 'combining accent');
  assert.deepEqual(graphemes(''), []);
});

test('clampText trims, drops line breaks and limits length', () => {
  assert.equal(clampText('  as '), 'as');
  assert.equal(clampText('ABCDE'), 'ABC');
  assert.equal(clampText('A\nB'), 'A B');
  assert.equal(clampText('🚀🚀🚀🚀'), '🚀🚀🚀');
  assert.equal(clampText('👨‍👩‍👧‍👦X', 1), '👨‍👩‍👧‍👦');
  assert.equal(clampText(null), '');
});

test('cssFont builds a canvas font string with emoji fallbacks', () => {
  assert.equal(cssFont('serif', 900, 120), `900 120px ${FONTS.serif.stack}, ${EMOJI_STACK}`);
  assert.ok(cssFont('nope', 700, 10).startsWith(`700 10px ${FONTS.sans.stack}`));
  assert.ok(cssFont('sans', 123, 10).startsWith('700 '), 'unknown weight falls back to bold');
  assert.ok(cssFont('mono', 400, 33.3333).startsWith('400 33.33px '));
  assert.ok(cssFont('mono', 400, 0).startsWith('400 1px '));
  assert.ok(cssFont('toString', 400, 10).includes(FONTS.sans.stack), 'ignores inherited keys');
});

test('formatBytes', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1023), '1023 B');
  assert.equal(formatBytes(1024), '1 KB');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5 MB');
  assert.equal(formatBytes(1024 * 1024 - 1), '1 MB');
  assert.equal(formatBytes(1024 * 1024 - 1024), '1023 KB');
  assert.equal(formatBytes(-1), '');
  assert.equal(formatBytes(Number.NaN), '');
});
