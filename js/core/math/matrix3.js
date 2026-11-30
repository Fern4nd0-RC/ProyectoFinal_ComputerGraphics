// @ts-check
/**
 * Matrices 3x3 en coordenadas homogéneas, guardadas por filas (row-major):
 *
 *   | m[0] m[1] m[2] |       | x |
 *   | m[3] m[4] m[5] |   ·   | y |
 *   | m[6] m[7] m[8] |       | 1 |
 *
 * Convención: los puntos son vectores columna, así que P' = M · P.
 * Para componer "primero A, luego B" se calcula B · A.
 *
 * @typedef {number[]} Mat3   arreglo de 9 números
 * @typedef {{x: number, y: number}} Point
 */

/** @returns {Mat3} */
export function identity() {
  return [1, 0, 0, 0, 1, 0, 0, 0, 1];
}

/**
 * Producto matricial A · B.
 * @param {Mat3} a @param {Mat3} b @returns {Mat3}
 */
export function multiply(a, b) {
  const r = new Array(9).fill(0);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      let sum = 0;
      for (let k = 0; k < 3; k++) sum += a[row * 3 + k] * b[k * 3 + col];
      r[row * 3 + col] = sum;
    }
  }
  return r;
}

/**
 * compose(A, B, C) = A · B · C  → al aplicarse a un punto, C actúa primero.
 * @param {...Mat3} ms @returns {Mat3}
 */
export function compose(...ms) {
  return ms.reduce((acc, m) => multiply(acc, m), identity());
}

/**
 * Aplica M a un punto (x, y, 1) y regresa (x', y') dividiendo entre w.
 * @param {Mat3} m @param {Point} p @returns {Point}
 */
export function applyToPoint(m, p) {
  const x = m[0] * p.x + m[1] * p.y + m[2];
  const y = m[3] * p.x + m[4] * p.y + m[5];
  const w = m[6] * p.x + m[7] * p.y + m[8];
  return { x: x / w, y: y / w };
}

/**
 * Inversa por adjunta / determinante. Se usa para llevar un clic del mundo
 * al espacio local de una figura (p. ej. la semilla del Flood Fill).
 * @param {Mat3} m @returns {Mat3}
 */
export function invert(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) throw new Error('La matriz no es invertible (determinante 0)');
  const inv = [
    A, -(b * i - c * h), b * f - c * e,
    B, a * i - c * g, -(a * f - c * d),
    C, -(a * h - b * g), a * e - b * d,
  ];
  return inv.map((v) => v / det);
}

/** Determinante de la parte lineal 2x2 (factor de cambio de área). @param {Mat3} m */
export function det2x2(m) {
  return m[0] * m[4] - m[1] * m[3];
}

/**
 * ¿La parte lineal es una semejanza (rotación/reflexión + escala uniforme)?
 * Ocurre cuando sus columnas son ortogonales y de igual longitud. Una
 * semejanza transforma círculos en círculos; cualquier otra matriz los
 * convierte en elipses.
 * @param {Mat3} m @param {number} [eps]
 */
export function isSimilarity(m, eps = 1e-9) {
  const [a, b, , c, d] = m;
  const dot = a * b + c * d;
  const len1 = a * a + c * c;
  const len2 = b * b + d * d;
  const scale = Math.max(1, len1, len2);
  return Math.abs(dot) <= eps * scale && Math.abs(len1 - len2) <= eps * scale;
}

// ---------------------------------------------------------------------------
// Transformaciones básicas
// ---------------------------------------------------------------------------

/**
 * | 1 0 dx |
 * | 0 1 dy |
 * | 0 0 1  |
 * @param {number} dx @param {number} dy @returns {Mat3}
 */
export function translation(dx, dy) {
  return [1, 0, dx, 0, 1, dy, 0, 0, 1];
}

/** Escalado respecto al origen. @param {number} sx @param {number} sy @returns {Mat3} */
export function scaling(sx, sy) {
  return [sx, 0, 0, 0, sy, 0, 0, 0, 1];
}

// ---------------------------------------------------------------------------
// Fase 3: rotación, escalado con pivote y reflexión
// ---------------------------------------------------------------------------

/**
 * Rotación de θ radianes respecto al origen (sentido antihorario, eje Y hacia arriba).
 *
 *   | cosθ  −senθ  0 |
 *   | senθ   cosθ  0 |
 *   |  0      0    1 |
 *
 * @param {number} theta @returns {Mat3}
 */
export function rotation(theta) {
  const c = clean(Math.cos(theta));
  const s = clean(Math.sin(theta));
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

/**
 * Rotación respecto a un pivote arbitrario p = (px, py):
 *   1. llevar el pivote al origen      T(−p)
 *   2. rotar respecto al origen        R(θ)
 *   3. regresar el pivote a su lugar   T(p)
 *
 *   M = T(p) · R(θ) · T(−p)
 *
 * @param {number} theta @param {number} px @param {number} py @returns {Mat3}
 */
export function rotationAround(theta, px, py) {
  return compose(translation(px, py), rotation(theta), translation(-px, -py));
}

/**
 * Escalado respecto a un pivote arbitrario:  M = T(p) · S(sx, sy) · T(−p)
 * @param {number} sx @param {number} sy @param {number} px @param {number} py @returns {Mat3}
 */
export function scalingAround(sx, sy, px, py) {
  return compose(translation(px, py), scaling(sx, sy), translation(-px, -py));
}

/**
 * Reflexión respecto a un eje:
 *
 *   eje X        eje Y        origen        recta y = x
 *   | 1  0 0 |   |−1 0 0 |    |−1  0 0 |    | 0 1 0 |
 *   | 0 −1 0 |   | 0 1 0 |    | 0 −1 0 |    | 1 0 0 |
 *   | 0  0 1 |   | 0 0 1 |    | 0  0 1 |    | 0 0 1 |
 *
 * @param {'x' | 'y' | 'origin' | 'y=x'} axis @returns {Mat3}
 */
export function reflection(axis) {
  switch (axis) {
    case 'x': return [1, 0, 0, 0, -1, 0, 0, 0, 1];
    case 'y': return [-1, 0, 0, 0, 1, 0, 0, 0, 1];
    case 'origin': return [-1, 0, 0, 0, -1, 0, 0, 0, 1];
    case 'y=x': return [0, 1, 0, 1, 0, 0, 0, 0, 1];
    default: throw new Error(`Eje de reflexión desconocido: ${axis}`);
  }
}

/**
 * Elimina el ruido de punto flotante (cos 90° = 6.1e−17 → 0) para que las
 * matrices se lean limpias en el inspector.
 * @param {number} v
 */
function clean(v) {
  return Math.abs(v) < 1e-12 ? 0 : v;
}
