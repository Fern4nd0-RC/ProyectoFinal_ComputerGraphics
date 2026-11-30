import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Viewport } from '../js/core/viewport.js';
import { History } from '../js/model/History.js';

test('el origen del mundo cae al centro del framebuffer y Y crece hacia arriba', () => {
  const vp = new Viewport(240, 150);
  assert.deepEqual(vp.toDevice({ x: 0, y: 0 }), { x: 120, y: 75 });
  assert.deepEqual(vp.toDevice({ x: 10, y: 10 }), { x: 130, y: 65 });
});

test('toWorld es la inversa de toDevice', () => {
  const vp = new Viewport(240, 150);
  const d = vp.toDevice({ x: -37, y: 21 });
  assert.deepEqual(vp.toWorld(d), { x: -37, y: 21 });
});

test('historial: deshacer y rehacer', () => {
  const h = new History();
  let state = 'A';
  h.record(state); state = 'B';
  h.record(state); state = 'C';
  state = h.undo(state); assert.equal(state, 'B');
  state = h.undo(state); assert.equal(state, 'A');
  assert.equal(h.undo(state), null);
  state = h.redo(state); assert.equal(state, 'B');
  h.record(state); state = 'D';
  assert.equal(h.canRedo, false, 'un cambio nuevo borra el futuro');
});
