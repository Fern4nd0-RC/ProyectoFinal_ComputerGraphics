// @ts-check
import { identity, applyToPoint, det2x2, isSimilarity } from '../core/math/matrix3.js';

/**
 * Entidades del modelo. Cada figura guarda sus vértices en coordenadas LOCALES
 * (las del momento en que se trazó) más una matriz acumulada `matrix`.
 * Las transformaciones nunca modifican los vértices: solo se premultiplica
 * la matriz, de modo que la composición siempre se puede inspeccionar.
 *
 * @typedef {import('../core/math/matrix3.js').Point} Point
 * @typedef {import('../core/math/matrix3.js').Mat3} Mat3
 * @typedef {'line' | 'circle' | 'polygon'} ShapeType
 * @typedef {{
 *   id: number,
 *   type: ShapeType,
 *   name: string,
 *   points: Point[],
 *   radius?: number,
 *   matrix: Mat3,
 *   stroke: string,
 *   fill: { seed: Point, color: string } | null
 * }} Shape
 */

let nextId = 1;

/** Ajusta el contador tras restaurar un historial. @param {Shape[]} shapes */
export function syncIds(shapes) {
  nextId = shapes.reduce((m, s) => Math.max(m, s.id), 0) + 1;
}

/** @param {ShapeType} type @param {string} label */
function base(type, label) {
  const id = nextId++;
  return { id, type, name: `${label} ${id}`, matrix: identity(), fill: null };
}

/** @param {Point} p0 @param {Point} p1 @param {string} stroke @returns {Shape} */
export function createLine(p0, p1, stroke) {
  return { ...base('line', 'Línea'), points: [p0, p1], stroke };
}

/** @param {Point} center @param {number} radius @param {string} stroke @returns {Shape} */
export function createCircle(center, radius, stroke) {
  return { ...base('circle', 'Círculo'), points: [center], radius, stroke };
}

/** @param {Point[]} points @param {string} stroke @param {string} [label] @returns {Shape} */
export function createPolygon(points, stroke, label = 'Polígono') {
  return { ...base('polygon', label), points, stroke };
}

/**
 * El rectángulo se guarda como polígono: rotado deja de ser rectángulo.
 * @param {Point} a @param {Point} b @param {string} stroke @returns {Shape}
 */
export function createRect(a, b, stroke) {
  const pts = [
    { x: a.x, y: a.y }, { x: b.x, y: a.y },
    { x: b.x, y: b.y }, { x: a.x, y: b.y },
  ];
  return createPolygon(pts, stroke, 'Rectángulo');
}

/** Vértices en coordenadas de mundo. @param {Shape} shape */
export function worldVertices(shape) {
  return shape.points.map((p) => applyToPoint(shape.matrix, p));
}

/**
 * ¿El círculo sigue siendo círculo? Solo si su matriz es una semejanza
 * (rotación, reflexión, traslación y escalado UNIFORME).
 * @param {Shape} shape
 */
export function isExactCircle(shape) {
  return shape.type === 'circle' && isSimilarity(shape.matrix);
}

/**
 * Centro y radio del círculo en el mundo. Con una semejanza el radio se
 * escala por √|det M|. Solo es válido si isExactCircle(shape).
 * @param {Shape} shape
 */
export function circleWorld(shape) {
  const center = applyToPoint(shape.matrix, shape.points[0]);
  const radius = (shape.radius ?? 0) * Math.sqrt(Math.abs(det2x2(shape.matrix)));
  return { center, radius };
}

/**
 * Contorno de un círculo deformado (escalado no uniforme → elipse).
 * Se muestrea la circunferencia en coordenadas LOCALES y cada punto se
 * transforma con la matriz de la figura; luego se traza como polígono
 * con Bresenham. Decisión de alcance documentada en docs/algoritmos.md.
 * @param {Shape} shape
 * @returns {Point[]} vértices en coordenadas de mundo
 */
export function circleOutline(shape) {
  const c = shape.points[0];
  const r = shape.radius ?? 0;
  const m = shape.matrix;
  // radio máximo tras la transformación ≈ mayor longitud de columna × r
  const stretch = Math.sqrt(Math.max(m[0] * m[0] + m[3] * m[3], m[1] * m[1] + m[4] * m[4]));
  const n = Math.max(24, Math.min(360, Math.ceil((2 * Math.PI * r * stretch) / 3)));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    pts.push(applyToPoint(m, { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) }));
  }
  return pts;
}

/** @param {Shape} shape @returns {Point} */
export function centroid(shape) {
  const v = worldVertices(shape);
  const sum = v.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / v.length, y: sum.y / v.length };
}

/** Aristas en coordenadas de mundo como pares [a, b]. @param {Shape} shape */
export function worldEdges(shape) {
  const v = shape.type === 'circle' ? circleOutline(shape) : worldVertices(shape);
  if (shape.type === 'line') return [[v[0], v[1]]];
  return v.map((p, i) => [p, v[(i + 1) % v.length]]);
}

/** @param {Point} p @param {Point} a @param {Point} b */
function distToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Distancia del punto al contorno de la figura. @param {Shape} shape @param {Point} p */
export function distanceTo(shape, p) {
  if (isExactCircle(shape)) {
    const { center, radius } = circleWorld(shape);
    return Math.abs(Math.hypot(p.x - center.x, p.y - center.y) - radius);
  }
  return Math.min(...worldEdges(shape).map(([a, b]) => distToSegment(p, a, b)));
}

/** Etiqueta legible del tipo. @param {Shape} shape */
export function typeLabel(shape) {
  return { line: 'Línea', circle: 'Círculo', polygon: `Polígono (${shape.points.length})` }[shape.type];
}
