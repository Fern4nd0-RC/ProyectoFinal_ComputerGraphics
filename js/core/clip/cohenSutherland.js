// @ts-check
/**
 * Recorte de líneas de Cohen-Sutherland.
 * Trabaja en coordenadas de MUNDO (antes de rasterizar).
 *
 * Códigos de región de 4 bits (TBRL):
 *
 *     1001 | 1000 | 1010
 *     -----+------+-----
 *     0001 | 0000 | 0010
 *     -----+------+-----
 *     0101 | 0100 | 0110
 *
 * @typedef {{xmin: number, ymin: number, xmax: number, ymax: number}} ClipWindow
 * @typedef {{x: number, y: number}} Point
 * @typedef {'aceptado' | 'rechazado' | 'recortado'} ClipStatus
 * @typedef {{
 *   p0: Point, p1: Point,
 *   outcodes: [number, number],
 *   status: ClipStatus,
 *   iterations: number
 * }} ClipResult
 */

export const INSIDE = 0b0000;
export const LEFT = 0b0001;
export const RIGHT = 0b0010;
export const BOTTOM = 0b0100;
export const TOP = 0b1000;

/**
 * Código de región de un punto respecto a la ventana.
 * @param {number} x @param {number} y @param {ClipWindow} win
 * @returns {number}
 */
export function computeOutcode(x, y, win) {
  let code = INSIDE;
  if (x < win.xmin) code |= LEFT;
  else if (x > win.xmax) code |= RIGHT;
  if (y < win.ymin) code |= BOTTOM;
  else if (y > win.ymax) code |= TOP;
  return code;
}

/** Código como cadena de 4 bits, p. ej. 9 → "1001". @param {number} code */
export function outcodeToString(code) {
  return code.toString(2).padStart(4, '0');
}

/**
 * Recorta el segmento p0-p1 contra la ventana.
 *
 *  1. Se calculan los outcodes c0 y c1.
 *  2. c0 | c1 = 0000 → ambos dentro: aceptación trivial.
 *  3. c0 & c1 ≠ 0000 → ambos del mismo lado exterior: rechazo trivial.
 *  4. Si no, se toma un extremo exterior, se intersecta con el borde que
 *     indica uno de sus bits (orden T, B, R, L), se reemplaza el extremo por
 *     la intersección, se recalcula su outcode y se repite.
 *
 * Intersecciones (ecuación paramétrica de la recta):
 *   borde horizontal y = yb:  x = x0 + (x1 − x0)·(yb − y0)/(y1 − y0)
 *   borde vertical   x = xb:  y = y0 + (y1 − y0)·(xb − x0)/(x1 − x0)
 *
 * @param {Point} p0 @param {Point} p1 @param {ClipWindow} win
 * @returns {ClipResult | null} null si el segmento se rechaza por completo
 */
export function clipLine(p0, p1, win) {
  let { x: x0, y: y0 } = p0;
  let { x: x1, y: y1 } = p1;
  let c0 = computeOutcode(x0, y0, win);
  let c1 = computeOutcode(x1, y1, win);
  /** @type {[number, number]} */
  const outcodes = [c0, c1];
  let iterations = 0;

  // Cada vuelta mueve un extremo sobre un borde; a lo más 4 por extremo.
  while (iterations <= 8) {
    if ((c0 | c1) === INSIDE) {
      return {
        p0: { x: x0, y: y0 }, p1: { x: x1, y: y1 }, outcodes,
        status: iterations === 0 ? 'aceptado' : 'recortado', iterations,
      };
    }
    if ((c0 & c1) !== INSIDE) return null;

    iterations++;
    const out = c0 !== INSIDE ? c0 : c1;
    let x, y;
    if (out & TOP) {
      x = x0 + ((x1 - x0) * (win.ymax - y0)) / (y1 - y0);
      y = win.ymax;
    } else if (out & BOTTOM) {
      x = x0 + ((x1 - x0) * (win.ymin - y0)) / (y1 - y0);
      y = win.ymin;
    } else if (out & RIGHT) {
      y = y0 + ((y1 - y0) * (win.xmax - x0)) / (x1 - x0);
      x = win.xmax;
    } else {
      y = y0 + ((y1 - y0) * (win.xmin - x0)) / (x1 - x0);
      x = win.xmin;
    }

    if (out === c0) {
      x0 = x; y0 = y;
      c0 = computeOutcode(x0, y0, win);
    } else {
      x1 = x; y1 = y;
      c1 = computeOutcode(x1, y1, win);
    }
  }
  return null; // no debería alcanzarse
}
