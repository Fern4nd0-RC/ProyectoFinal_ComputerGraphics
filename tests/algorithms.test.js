/**
 * Pruebas de los algoritmos de las fases 2 y 4:
 * punto medio, Cohen-Sutherland, Flood Fill y modelos de color.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { midpointCircle } from '../js/core/raster/midpointCircle.js';
import { computeOutcode, clipLine, INSIDE, LEFT, RIGHT, BOTTOM, TOP } from '../js/core/clip/cohenSutherland.js';
import { floodFill } from '../js/core/fill/floodFill.js';
import { rgbToHsl, hslToRgb } from '../js/core/color/color.js';
import { Framebuffer, colorsEqual } from '../js/core/framebuffer.js';
import { bresenhamLine } from '../js/core/raster/bresenham.js';

// --- Punto medio -------------------------------------------------------------
test('punto medio: todos los píxeles están a ~r del centro', () => {
  const r = 10;
  const pts = midpointCircle(0, 0, r);
  assert.ok(pts.length > 0);
  for (const p of pts) assert.ok(Math.abs(Math.hypot(p.x, p.y) - r) <= 0.5 + 1e-9);
});

test('punto medio: simetría de 8 octantes y extremos', () => {
  const set = new Set(midpointCircle(5, 5, 7).map((p) => `${p.x},${p.y}`));
  for (const k of ['12,5', '-2,5', '5,12', '5,-2']) assert.ok(set.has(k), `falta ${k}`);
});

test('punto medio: radio 0 es un solo píxel', () => {
  assert.deepEqual(midpointCircle(3, 4, 0).map((p) => `${p.x},${p.y}`).filter((v, i, a) => a.indexOf(v) === i), ['3,4']);
});

// --- Cohen-Sutherland ------------------------------------------------------
const win = { xmin: -10, ymin: -10, xmax: 10, ymax: 10 };

test('outcodes de las 9 regiones', () => {
  assert.equal(computeOutcode(0, 0, win), INSIDE);
  assert.equal(computeOutcode(-20, 0, win), LEFT);
  assert.equal(computeOutcode(20, 0, win), RIGHT);
  assert.equal(computeOutcode(0, -20, win), BOTTOM);
  assert.equal(computeOutcode(0, 20, win), TOP);
  assert.equal(computeOutcode(-20, 20, win), TOP | LEFT);
  assert.equal(computeOutcode(20, -20, win), BOTTOM | RIGHT);
});

test('aceptación y rechazo triviales', () => {
  const inside = clipLine({ x: -5, y: 0 }, { x: 5, y: 3 }, win);
  assert.deepEqual([inside?.p0, inside?.p1], [{ x: -5, y: 0 }, { x: 5, y: 3 }]);
  assert.equal(clipLine({ x: 20, y: 0 }, { x: 30, y: 5 }, win), null);
});

test('recorte con intersección en dos bordes', () => {
  const r = clipLine({ x: -20, y: 0 }, { x: 20, y: 0 }, win);
  assert.deepEqual([r?.p0, r?.p1], [{ x: -10, y: 0 }, { x: 10, y: 0 }]);
});

test('segmento que cruza esquinas sin entrar se rechaza', () => {
  assert.equal(clipLine({ x: -15, y: 5 }, { x: -5, y: 20 }, win), null);
});

// --- Flood Fill --------------------------------------------------------------
test('flood fill rellena solo el interior del cuadrado', () => {
  const fb = new Framebuffer(20, 20);
  const white = [255, 255, 255, 255], black = [0, 0, 0, 255], blue = [0, 0, 255, 255];
  fb.clear(white);
  const sq = [[2, 2], [12, 2], [12, 12], [2, 12]];
  sq.forEach(([x, y], i) => {
    const [x1, y1] = sq[(i + 1) % 4];
    for (const p of bresenhamLine(x, y, x1, y1)) fb.setPixel(p.x, p.y, black);
  });
  const painted = floodFill(fb, 6, 6, blue);
  assert.equal(painted, 9 * 9);
  assert.ok(colorsEqual(fb.getPixel(6, 6), blue));
  assert.ok(colorsEqual(fb.getPixel(0, 0), white), 'no debe escapar');
  assert.ok(colorsEqual(fb.getPixel(2, 2), black), 'no pinta el borde');
});

test('flood fill iterativo soporta regiones grandes', () => {
  const fb = new Framebuffer(1000, 1000);
  fb.clear([255, 255, 255, 255]);
  assert.equal(floodFill(fb, 500, 500, [1, 2, 3, 255]), 1000 * 1000);
});

// --- Color -------------------------------------------------------------------
test('RGB → HSL en colores conocidos', () => {
  assert.deepEqual(rgbToHsl(255, 0, 0), { h: 0, s: 1, l: 0.5 });
  assert.deepEqual(rgbToHsl(0, 255, 0), { h: 120, s: 1, l: 0.5 });
  const gray = rgbToHsl(128, 128, 128);
  assert.equal(gray.s, 0);
});

test('HSL → RGB ida y vuelta', () => {
  for (const rgb of [[255, 0, 0], [12, 200, 77], [30, 30, 30], [250, 240, 10]]) {
    const { h, s, l } = rgbToHsl(...rgb);
    assert.deepEqual(hslToRgb(h, s, l), rgb);
  }
});

test('punto medio: sin huecos (8-conexo) y sin duplicados', () => {
  for (const r of [1, 5, 17, 40]) {
    const pts = midpointCircle(0, 0, r);
    assert.equal(new Set(pts.map((p) => `${p.x},${p.y}`)).size, pts.length);
    for (const p of pts) {
      const vecinos = pts.filter((q) => q !== p && Math.abs(q.x - p.x) <= 1 && Math.abs(q.y - p.y) <= 1);
      assert.ok(vecinos.length >= 2, `píxel aislado en r=${r}: ${p.x},${p.y}`);
    }
  }
});

test('Cohen-Sutherland reporta outcodes y estado', () => {
  const r = clipLine({ x: -20, y: 0 }, { x: 5, y: 5 }, win);
  assert.deepEqual(r?.outcodes, [LEFT, INSIDE]);
  assert.equal(r?.status, 'recortado');
  assert.equal(clipLine({ x: 0, y: 0 }, { x: 1, y: 1 }, win)?.status, 'aceptado');
});

test('Cohen-Sutherland: segmento diagonal que atraviesa toda la ventana', () => {
  const r = clipLine({ x: -20, y: -20 }, { x: 20, y: 20 }, win);
  assert.deepEqual([r?.p0, r?.p1], [{ x: -10, y: -10 }, { x: 10, y: 10 }]);
});

test('flood fill con semilla fuera del framebuffer o del mismo color no pinta nada', () => {
  const fb = new Framebuffer(5, 5);
  fb.clear([1, 1, 1, 255]);
  assert.equal(floodFill(fb, -1, 2, [9, 9, 9, 255]), 0);
  assert.equal(floodFill(fb, 2, 2, [1, 1, 1, 255]), 0);
});

test('flood fill respeta regiones en forma de U (necesita tramos arriba y abajo)', () => {
  const fb = new Framebuffer(9, 7);
  const white = [255, 255, 255, 255], black = [0, 0, 0, 255], red = [255, 0, 0, 255];
  fb.clear(white);
  // muro vertical en x = 4 de y = 0 a y = 4: la región forma una U alrededor
  for (let y = 0; y <= 4; y++) fb.setPixel(4, y, black);
  const painted = floodFill(fb, 0, 0, red);
  assert.equal(painted, 9 * 7 - 5);
  assert.ok(colorsEqual(fb.getPixel(8, 0), red), 'llega al otro brazo de la U');
});
