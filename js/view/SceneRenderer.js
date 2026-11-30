// @ts-check
import { bresenhamLine } from '../core/raster/bresenham.js';
import { midpointCircle } from '../core/raster/midpointCircle.js';
import { clipLine } from '../core/clip/cohenSutherland.js';
import { floodFill } from '../core/fill/floodFill.js';
import { hexToRgb } from '../core/color/color.js';
import { colorsEqual } from '../core/framebuffer.js';
import { applyToPoint } from '../core/math/matrix3.js';
import { worldEdges, circleWorld, isExactCircle } from '../model/shapes.js';

/**
 * Pipeline de dibujo de un cuadro (parte de la VISTA; no usa el DOM):
 *   1. limpiar framebuffer
 *   2. (los ejes se dibujan al final, detrás de todo)
 *   3. contornos: (mundo) → Cohen-Sutherland → (dispositivo) → Bresenham / punto medio
 *      (un círculo con escalado no uniforme se traza como polígono, ver shapes.circleOutline)
 *   4. ventana de recorte (si está activa) y rellenos (Flood Fill sobre el framebuffer)
 *   5. figura en construcción (preview)
 *
 * @typedef {import('../core/framebuffer.js').Framebuffer} Framebuffer
 * @typedef {import('../core/framebuffer.js').RGBA} RGBA
 * @typedef {import('../core/viewport.js').Viewport} Viewport
 * @typedef {import('../model/SceneModel.js').SceneState} SceneState
 * @typedef {import('../core/math/matrix3.js').Point} Point
 * @typedef {{ type: string, points: Point[], radius?: number }} Preview
 */

const BG = /** @type {RGBA} */ ([255, 255, 255, 255]);
const AXIS = /** @type {RGBA} */ ([206, 212, 218, 255]);
const SELECTED = /** @type {RGBA} */ ([13, 110, 253, 255]);   // --bs-primary
const CLIP_WIN = /** @type {RGBA} */ ([253, 126, 20, 255]);   // --bs-orange
const PREVIEW = /** @type {RGBA} */ ([173, 181, 189, 255]);   // --bs-gray-500

/**
 * @param {{ fb: Framebuffer, viewport: Viewport, scene: Readonly<SceneState>,
 *           showAxes: boolean, preview: Preview | null }} args
 */
export function renderScene({ fb, viewport, scene, showAxes, preview }) {
  fb.clear(BG);

  const clip = scene.clip.enabled ? scene.clip : null;

  for (const shape of scene.shapes) {
    const color = shape.id === scene.selectedId ? SELECTED : hexToRgb(shape.stroke);
    if (isExactCircle(shape)) {
      drawCircle(fb, viewport, shape, color, clip);
    } else {
      for (const [a, b] of worldEdges(shape)) drawSegment(fb, viewport, a, b, color, clip);
    }
  }

  // Con recorte activo, el borde de la ventana se dibuja ANTES del relleno:
  // cierra las figuras que el recorte dejó abiertas y evita que el Flood Fill
  // se escape por fuera de la ventana.
  if (clip) drawClipWindow(fb, viewport, clip);

  for (const shape of scene.shapes) {
    const fill = shape.fill;
    if (!fill) continue;
    const seedWorld = applyToPoint(shape.matrix, fill.seed);
    if (clip && !insideWindow(seedWorld, clip)) continue; // semilla recortada
    const seed = viewport.toDevice(seedWorld);
    floodFill(fb, seed.x, seed.y, hexToRgb(fill.color));
  }

  // Se repinta encima para que el relleno no tape el borde de la ventana.
  if (clip) drawClipWindow(fb, viewport, clip);

  // Los ejes van al final y solo sobre píxeles de fondo: si se dibujaran
  // antes, el Flood Fill los tomaría como borde y cortaría los rellenos.
  if (showAxes) drawAxes(fb, viewport);

  if (preview) drawPreview(fb, viewport, preview);
}

/** Ejes cartesianos solo sobre el fondo. @param {Framebuffer} fb @param {Viewport} vp */
function drawAxes(fb, vp) {
  const b = vp.worldBounds();
  const segs = [[{ x: b.xmin, y: 0 }, { x: b.xmax, y: 0 }], [{ x: 0, y: b.ymin }, { x: 0, y: b.ymax }]];
  for (const [a, c] of segs) {
    const da = vp.toDevice(a), dc = vp.toDevice(c);
    for (const p of bresenhamLine(da.x, da.y, dc.x, dc.y)) {
      if (colorsEqual(fb.getPixel(p.x, p.y), BG)) fb.setPixel(p.x, p.y, AXIS);
    }
  }
}

/** @param {Point} p @param {{xmin: number, ymin: number, xmax: number, ymax: number}} w */
function insideWindow(p, w) {
  return p.x >= w.xmin && p.x <= w.xmax && p.y >= w.ymin && p.y <= w.ymax;
}

/** @param {Framebuffer} fb @param {Viewport} vp @param {{xmin: number, ymin: number, xmax: number, ymax: number}} w */
function drawClipWindow(fb, vp, w) {
  const c = [{ x: w.xmin, y: w.ymin }, { x: w.xmax, y: w.ymin }, { x: w.xmax, y: w.ymax }, { x: w.xmin, y: w.ymax }];
  c.forEach((p, i) => plotSegment(fb, vp, p, c[(i + 1) % 4], CLIP_WIN));
}

/** @param {Framebuffer} fb @param {Viewport} vp @param {Point} a @param {Point} b @param {RGBA} color */
function plotSegment(fb, vp, a, b, color) {
  const da = vp.toDevice(a), db = vp.toDevice(b);
  for (const p of bresenhamLine(da.x, da.y, db.x, db.y)) fb.setPixel(p.x, p.y, color);
}

/**
 * @param {Framebuffer} fb @param {Viewport} vp @param {Point} a @param {Point} b
 * @param {RGBA} color @param {any} clip
 */
function drawSegment(fb, vp, a, b, color, clip) {
  if (!clip) return plotSegment(fb, vp, a, b, color);
  const res = clipLine(a, b, clip);
  if (res) plotSegment(fb, vp, res.p0, res.p1, color);
}

/**
 * Los círculos se recortan a nivel de píxel: Cohen-Sutherland solo aplica a segmentos.
 * @param {Framebuffer} fb @param {Viewport} vp @param {import('../model/shapes.js').Shape} shape
 * @param {RGBA} color @param {any} clip
 */
function drawCircle(fb, vp, shape, color, clip) {
  const { center, radius } = circleWorld(shape);
  const c = vp.toDevice(center);
  for (const p of midpointCircle(c.x, c.y, Math.round(radius))) {
    if (clip && !insideWindow(vp.toWorld(p), clip)) continue;
    fb.setPixel(p.x, p.y, color);
  }
}

/** @param {Framebuffer} fb @param {Viewport} vp @param {Preview} pv */
function drawPreview(fb, vp, pv) {
  if (pv.type === 'circle') {
    const c = vp.toDevice(pv.points[0]);
    for (const p of midpointCircle(c.x, c.y, Math.round(pv.radius ?? 0))) fb.setPixel(p.x, p.y, PREVIEW);
    return;
  }
  const pts = pv.points;
  for (let i = 0; i < pts.length - 1; i++) plotSegment(fb, vp, pts[i], pts[i + 1], PREVIEW);
  if (pv.type === 'rect' && pts.length === 4) plotSegment(fb, vp, pts[3], pts[0], PREVIEW);
}
