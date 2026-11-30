// @ts-check
/**
 * Algoritmo de Bresenham para segmentos de recta (versión entera generalizada
 * a los 8 octantes). Trabaja en coordenadas de dispositivo.
 *
 * Implementado como referencia para que la estructura base pueda dibujar.
 * Para el reporte conviene documentar la derivación del parámetro de decisión;
 * bresenhamSteps conserva el error de cada paso para un modo didáctico.
 *
 * @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1
 * @returns {{x: number, y: number}[]} píxeles del segmento, extremos incluidos
 */
export function bresenhamLine(x0, y0, x1, y1) {
  return bresenhamSteps(x0, y0, x1, y1).map(({ x, y }) => ({ x, y }));
}

/**
 * @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1
 * @returns {{x: number, y: number, err: number}[]}
 */
export function bresenhamSteps(x0, y0, x1, y1) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  x1 = Math.round(x1); y1 = Math.round(y1);

  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;

  const steps = [];
  for (;;) {
    steps.push({ x: x0, y: y0, err });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return steps;
}
