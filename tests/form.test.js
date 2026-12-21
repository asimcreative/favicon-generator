import test from 'node:test';
import assert from 'node:assert/strict';
import { bindColorFields } from '../js/ui/form.js';

/** The parts of an <input> that bindColorFields() uses. */
class FakeInput extends EventTarget {
  constructor(value) {
    super();
    this.value = value;
    this.attributes = new Map();
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  /** Types a value, then leaves the field, with the events a browser sends. */
  enter(value) {
    this.value = value;
    this.dispatchEvent(new Event('input'));
    this.dispatchEvent(new Event('change'));
    this.dispatchEvent(new Event('blur'));
  }
}

function colorField(onChange) {
  const swatch = new FakeInput('#00dca0');
  const text = new FakeInput('#00dca0');
  const wrap = { querySelector: (selector) => (selector.includes('color') ? swatch : text) };
  bindColorFields({ querySelectorAll: () => [wrap] }, () => onChange(text.value));
  return { swatch, text };
}

test('a colour field that falls back to the last valid colour reports the change', () => {
  const seen = [];
  const { text } = colorField((value) => seen.push(value));
  text.enter('#12345');
  assert.equal(text.value, '#00dca0');
  assert.equal(seen.at(-1), '#00dca0');
  assert.equal(text.attributes.has('aria-invalid'), false);
});

test('leaving a valid colour field does not report a change', () => {
  const seen = [];
  const { swatch, text } = colorField((value) => seen.push(value));
  text.enter('#123456');
  assert.equal(swatch.value, '#123456');
  assert.deepEqual(seen, []);
});
