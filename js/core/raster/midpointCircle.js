// @ts-check

/**
 * Algoritmo de punto medio para circunferencias.
 *
 * Función implícita:  f(x, y) = x² + y² − r²
 *   f < 0 → el punto está dentro de la circunferencia
 *   f > 0 → el punto está fuera
 *
 * Se recorre el segundo octante (de (0, r) hacia x = y). En cada paso x avanza
 * 1 y hay que elegir entre y (E) o y − 1 (SE). Se evalúa f en el punto medio
 * entre ambos candidatos, M = (x + 1, y − ½):
 *
 *   p = f(x + 1, y − ½)
 *   p < 0  → M está dentro, la curva pasa por arriba → se elige E
 *            p ← p + 2x + 3
 *   p ≥ 0  → M está fuera → se elige SE  (y ← y − 1)
 *            p ← p + 2(x − y) + 5
 *
 * Valor inicial en (0, r):  p₀ = f(1, r − ½) = 5/4 − r  ≈ 1 − r  (aritmética entera).
 *
 * Cada punto calculado se refleja en los 8 octantes por la simetría del círculo.
 * Solo usa sumas y comparaciones enteras.
 *
 * @param {number} xc @param {number} yc @param {number} r  (coordenadas de dispositivo)
 * @returns {{x: number, y: number}[]} píxeles de la circunferencia, sin duplicados
 */
export function midpointCircle(xc, yc, r) {
  return midpointCircleSteps(xc, yc, r).pixels;
}

/**
 * Igual que midpointCircle, pero conserva el parámetro de decisión de cada
 * paso del octante base (útil para mostrar el algoritmo paso a paso).
 * @param {number} xc @param {number} yc @param {number} r
 */
export function midpointCircleSteps(xc, yc, r) {
  xc = Math.round(xc);
  yc = Math.round(yc);
  r = Math.round(Math.abs(r));

  /** @type {{x: number, y: number}[]} */
  const pixels = [];
  /** @type {{x: number, y: number, p: number}[]} */
  const steps = [];
  const seen = new Set();
  /** @param {number} x @param {number} y */
  const plot = (x, y) => {
    const key = `${x},${y}`;
    if (seen.has(key)) return;
    seen.add(key);
    pixels.push({ x, y });
  };

  let x = 0;
  let y = r;
  let p = 1 - r;

  while (x <= y) {
    steps.push({ x, y, p });
    plot(xc + x, yc + y); plot(xc - x, yc + y);
    plot(xc + x, yc - y); plot(xc - x, yc - y);
    plot(xc + y, yc + x); plot(xc - y, yc + x);
    plot(xc + y, yc - x); plot(xc - y, yc - x);

    if (p < 0) {
      p += 2 * x + 3;
    } else {
      p += 2 * (x - y) + 5;
      y--;
    }
    x++;
  }

  return { pixels, steps };
}
