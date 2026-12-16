import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  centeredTextOrigin,
  clamp,
  contentPadding,
  downscaleSteps,
  fitFontSize,
  fitRect,
  innerSize,
  scaleBox,
  shapeRadius,
} from '../js/lib/geometry.js';

test('clamp handles bounds and junk', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
  assert.equal(clamp('7', 0, 10), 7);
  assert.equal(clamp('x', 2, 10), 2);
  assert.equal(clamp(Number.NaN, 2, 10), 2);
});

test('shapeRadius per shape', () => {
  assert.equal(shapeRadius('square', 512), 0);
  assert.equal(shapeRadius('circle', 512), 256);
  assert.equal(shapeRadius('rounded', 100, 20), 20);
  assert.equal(shapeRadius('rounded', 100, 80), 50, 'never more than half the side');
  assert.equal(shapeRadius('rounded', 100, -5), 0);
  assert.equal(shapeRadius('unknown', 100), 0);
});

test('innerSize removes padding on both sides, capped at 40%', () => {
  assert.equal(innerSize(100, 0), 100);
  assert.equal(innerSize(100, 10), 80);
  assert.equal(Math.round(innerSize(100, 90)), 20);
});

test('fitRect contain keeps the whole image inside the padded area', () => {
  assert.deepEqual(fitRect(200, 100, 100), { x: 0, y: 25, width: 100, height: 50 });
  assert.deepEqual(fitRect(100, 200, 100, { padding: 10 }), { x: 30, y: 10, width: 40, height: 80 });
  assert.deepEqual(fitRect(64, 64, 512), { x: 0, y: 0, width: 512, height: 512 });
});

test('fitRect cover fills the padded area and centres the overflow', () => {
  assert.deepEqual(fitRect(200, 100, 100, { fit: 'cover' }), { x: -50, y: 0, width: 200, height: 100 });
  const r = fitRect(300, 600, 100, { fit: 'cover', padding: 25 });
  assert.equal(r.width, 50);
  assert.equal(r.height, 100);
  assert.equal(r.x, 25);
  assert.equal(r.y, 0);
});

test('fitRect rejects images without a size', () => {
  assert.throws(() => fitRect(0, 10, 100), /no size/);
  assert.throws(() => fitRect(10, Number.NaN, 100), /no size/);
});

test('fitFontSize limits by the larger of width and height', () => {
  // Wide text: 200 wide, 100 tall at 100px; 80px inner -> width limits.
  assert.equal(fitFontSize({ left: 0, right: 200, ascent: 80, descent: 20 }, 100, 100, 10), 40);
  // Tall glyph: 50 wide, 100 tall at 100px.
  assert.equal(fitFontSize({ left: 5, right: 45, ascent: 70, descent: 30 }, 100, 100, 0), 100);
  // Nothing visible (e.g. a space).
  assert.equal(fitFontSize({ left: 0, right: 0, ascent: 0, descent: 0 }, 100, 100, 0), 0);
});

test('centeredTextOrigin puts the glyph box in the middle', () => {
  const box = { left: 2, right: 58, ascent: 70, descent: 10 };
  const { x, y } = centeredTextOrigin(box, 100);
  // Glyph spans [x - left, x + right] and [y - ascent, y + descent].
  assert.equal(x - box.left + (x + box.right), 100);
  assert.equal(y - box.ascent + (y + box.descent), 100);
});

test('scaleBox multiplies every side', () => {
  assert.deepEqual(scaleBox({ left: 1, right: 2, ascent: 3, descent: 4 }, 2), { left: 2, right: 4, ascent: 6, descent: 8 });
});

test('downscaleSteps halves until the target', () => {
  assert.deepEqual(downscaleSteps(512, 16), [256, 128, 64, 32, 16]);
  assert.deepEqual(downscaleSteps(512, 48), [256, 128, 64, 48]);
  assert.deepEqual(downscaleSteps(512, 180), [256, 180]);
  assert.deepEqual(downscaleSteps(512, 192), [256, 192]);
  assert.deepEqual(downscaleSteps(512, 300), [300]);
  assert.deepEqual(downscaleSteps(512, 512), [512]);
  assert.deepEqual(downscaleSteps(100, 200), [200]);
  assert.throws(() => downscaleSteps(512, 0), /positive/);
});

test('contentPadding keeps content clear of round corners', () => {
  assert.equal(contentPadding('square', 22, 10), 10);
  assert.equal(contentPadding('circle', 0, 10), 18);
  assert.equal(contentPadding('rounded', 20, 10), 13);
  assert.equal(contentPadding('rounded', 0, 0), 0);
  assert.equal(contentPadding('circle', 0, 39), 40, 'capped at 40');
});
