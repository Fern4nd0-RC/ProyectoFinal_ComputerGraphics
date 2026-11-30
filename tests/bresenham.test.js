import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bresenhamLine } from '../js/core/raster/bresenham.js';

const key = (p) => `${p.x},${p.y}`;

test('incluye ambos extremos', () => {
  const pts = bresenhamLine(2, 3, 9, 6);
  assert.deepEqual(pts[0], { x: 2, y: 3 });
  assert.deepEqual(pts.at(-1), { x: 9, y: 6 });
});

test('línea horizontal, vertical y diagonal', () => {
  assert.equal(bresenhamLine(0, 0, 10, 0).length, 11);
  assert.ok(bresenhamLine(0, 0, 0, -7).every((p) => p.x === 0));
  assert.deepEqual(bresenhamLine(0, 0, 3, 3).map(key), ['0,0', '1,1', '2,2', '3,3']);
});

test('un píxel por columna en pendiente suave y por fila en pendiente pronunciada', () => {
  const gentle = bresenhamLine(0, 0, 20, 7);
  assert.equal(new Set(gentle.map((p) => p.x)).size, gentle.length);
  const steep = bresenhamLine(0, 0, 7, 20);
  assert.equal(new Set(steep.map((p) => p.y)).size, steep.length);
});

test('el conjunto de píxeles no depende de la dirección (8 octantes)', () => {
  for (const [x1, y1] of [[9, 4], [4, 9], [-4, 9], [-9, 4], [-9, -4], [-4, -9], [4, -9], [9, -4]]) {
    const ida = bresenhamLine(0, 0, x1, y1);
    const vuelta = bresenhamLine(x1, y1, 0, 0);
    assert.equal(ida.length, vuelta.length, `octante hacia (${x1}, ${y1})`);
    // píxeles conectados: cada paso avanza a lo más 1 en x y en y
    ida.slice(1).forEach((p, i) => {
      assert.ok(Math.abs(p.x - ida[i].x) <= 1 && Math.abs(p.y - ida[i].y) <= 1);
    });
  }
});
