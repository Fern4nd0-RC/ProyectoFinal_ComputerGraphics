import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Framebuffer } from '../js/core/framebuffer.js';
import { framebufferToSVG } from '../js/core/export/svg.js';

const WHITE = [255, 255, 255, 255];
const RED = [255, 0, 0, 255];

test('SVG: el color dominante se exporta como fondo y no genera rachas', () => {
  const fb = new Framebuffer(4, 3);
  fb.clear(WHITE);
  const svg = framebufferToSVG(fb);
  assert.match(svg, /<rect width="4" height="3" fill="#ffffff"\/>/);
  assert.doesNotMatch(svg, /<path/);
});

test('SVG: píxeles consecutivos del mismo color se agrupan en una racha', () => {
  const fb = new Framebuffer(5, 2);
  fb.clear(WHITE);
  for (let x = 1; x <= 3; x++) fb.setPixel(x, 0, RED);
  fb.setPixel(4, 1, RED);
  const svg = framebufferToSVG(fb);
  // Un solo <path> para el rojo con dos rachas: (1,0) de largo 3 y (4,1) de largo 1
  assert.match(svg, /<path fill="#ff0000" d="M1 0h3v1h-3zM4 1h1v1h-1z"\/>/);
});

test('SVG: el tamaño de píxel escala el documento sin cambiar el viewBox', () => {
  const fb = new Framebuffer(10, 6);
  fb.clear(WHITE);
  const svg = framebufferToSVG(fb, { pixelSize: 4 });
  assert.match(svg, /width="40" height="24" viewBox="0 0 10 6"/);
});
