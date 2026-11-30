import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SceneModel } from '../js/model/SceneModel.js';
import { SettingsModel } from '../js/model/SettingsModel.js';
import { createLine, createRect, worldVertices } from '../js/model/shapes.js';
import { translation } from '../js/core/math/matrix3.js';

/** Registra los motivos de cada evento 'change'. */
function spy(model) {
  const reasons = [];
  model.addEventListener('change', (e) => reasons.push(e.detail.reason ?? e.detail.key));
  return reasons;
}

test('agregar figura la selecciona y notifica', () => {
  const m = new SceneModel();
  const reasons = spy(m);
  const line = createLine({ x: 0, y: 0 }, { x: 10, y: 0 }, '#000000');
  m.addShape(line);
  assert.equal(m.shapes.length, 1);
  assert.equal(m.selectedId, line.id);
  assert.deepEqual(reasons, ['add']);
});

test('transformar premultiplica la matriz sin tocar los vértices locales', () => {
  const m = new SceneModel();
  const r = createRect({ x: 0, y: 0 }, { x: 4, y: 2 }, '#000000');
  m.addShape(r);
  m.transformShape(r.id, translation(5, 1));
  m.transformShape(r.id, translation(-1, 1));
  const s = m.find(r.id);
  assert.deepEqual(s.points[0], { x: 0, y: 0 });
  assert.deepEqual(worldVertices(s)[0], { x: 4, y: 2 });
});

test('deshacer y rehacer restauran la escena completa', () => {
  const m = new SceneModel();
  const a = createLine({ x: 0, y: 0 }, { x: 1, y: 1 }, '#000000');
  m.addShape(a);
  m.transformShape(a.id, translation(10, 0));
  m.undo();
  assert.deepEqual(worldVertices(m.find(a.id))[0], { x: 0, y: 0 });
  m.undo();
  assert.equal(m.shapes.length, 0);
  assert.equal(m.canUndo, false);
  m.redo();
  m.redo();
  assert.deepEqual(worldVertices(m.find(a.id))[0], { x: 10, y: 0 });
});

test('seleccionar no entra al historial', () => {
  const m = new SceneModel();
  const a = createLine({ x: 0, y: 0 }, { x: 1, y: 1 }, '#000000');
  m.addShape(a);
  m.select(null);
  m.undo();
  assert.equal(m.shapes.length, 0, 'el único paso deshacible era agregar');
});

test('hitTest encuentra la figura más cercana dentro de la tolerancia', () => {
  const m = new SceneModel();
  const a = createLine({ x: 0, y: 0 }, { x: 20, y: 0 }, '#000000');
  m.addShape(a);
  assert.equal(m.hitTest({ x: 10, y: 2 }, 3)?.id, a.id);
  assert.equal(m.hitTest({ x: 10, y: 9 }, 3), null);
});

test('SettingsModel notifica solo cuando el valor cambia', () => {
  const s = new SettingsModel();
  const keys = spy(s);
  s.set('pixelSize', 4); // ya era 4
  s.set('pixelSize', 8);
  assert.deepEqual(keys, ['pixelSize']);
  assert.equal(s.values.pixelSize, 8);
});

test('un círculo con escalado no uniforme se vuelve contorno poligonal', async () => {
  const { createCircle, isExactCircle, circleOutline } = await import('../js/model/shapes.js');
  const { scaling } = await import('../js/core/math/matrix3.js');
  const m = new SceneModel();
  const c = createCircle({ x: 0, y: 0 }, 10, '#000000');
  m.addShape(c);
  assert.equal(isExactCircle(m.find(c.id)), true);
  m.transformShape(c.id, scaling(2, 1));
  const s = m.find(c.id);
  assert.equal(isExactCircle(s), false);
  const xs = circleOutline(s).map((p) => p.x);
  assert.ok(Math.abs(Math.max(...xs) - 20) < 1e-9, 'semieje mayor = 20');
});
