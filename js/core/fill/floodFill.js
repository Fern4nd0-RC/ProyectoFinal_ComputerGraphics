// @ts-check
/**
 * Relleno por inundación, versión por líneas de barrido (scanline flood fill).
 * Opera sobre el framebuffer en coordenadas de dispositivo, DESPUÉS de dibujar
 * los contornos.
 *
 * - Color objetivo: el del píxel semilla. Se pinta con fillColor toda la región
 *   4-conexa de ese color.
 * - Iterativo con pila explícita: la versión recursiva (un llamado por píxel)
 *   desborda la pila de JavaScript con regiones de miles de píxeles.
 *
 * Por qué scanline y no la versión simple de 4 vecinos:
 *   En lugar de apilar cada píxel, se rellena de un jalón el tramo horizontal
 *   completo que contiene a la semilla y solo se apila UN píxel por cada tramo
 *   nuevo encontrado arriba y abajo. La pila crece con el número de tramos,
 *   no con el número de píxeles.
 *
 * @param {import('../framebuffer.js').Framebuffer} fb
 * @param {number} x @param {number} y
 * @param {import('../framebuffer.js').RGBA} fillColor
 * @returns {number} cantidad de píxeles pintados
 */
export function floodFill(fb, x, y, fillColor) {
  x = Math.round(x);
  y = Math.round(y);
  if (!fb.inBounds(x, y)) return 0;

  const { width: w, height: h, data } = fb;
  const seed = (y * w + x) * 4;
  const tr = data[seed], tg = data[seed + 1], tb = data[seed + 2], ta = data[seed + 3];
  const [fr, fg, fbl, fa] = fillColor;
  if (tr === fr && tg === fg && tb === fbl && ta === fa) return 0;

  /** ¿El píxel i (índice lineal) tiene el color objetivo? @param {number} i */
  const matches = (i) => {
    const o = i * 4;
    return data[o] === tr && data[o + 1] === tg && data[o + 2] === tb && data[o + 3] === ta;
  };
  /** @param {number} i */
  const paint = (i) => {
    const o = i * 4;
    data[o] = fr; data[o + 1] = fg; data[o + 2] = fbl; data[o + 3] = fa;
  };

  const stack = [y * w + x];
  let painted = 0;

  while (stack.length) {
    const idx = /** @type {number} */ (stack.pop());
    if (!matches(idx)) continue;

    const row = (idx / w) | 0;
    let col = idx - row * w;
    const rowStart = row * w;

    // 1. Retroceder hasta el inicio del tramo
    while (col > 0 && matches(rowStart + col - 1)) col--;

    // 2. Pintar hacia la derecha, buscando tramos nuevos arriba y abajo
    let spanAbove = false;
    let spanBelow = false;
    while (col < w && matches(rowStart + col)) {
      paint(rowStart + col);
      painted++;

      if (row > 0) {
        const up = rowStart - w + col;
        if (matches(up)) {
          if (!spanAbove) { stack.push(up); spanAbove = true; }
        } else spanAbove = false;
      }
      if (row < h - 1) {
        const down = rowStart + w + col;
        if (matches(down)) {
          if (!spanBelow) { stack.push(down); spanBelow = true; }
        } else spanBelow = false;
      }
      col++;
    }
  }
  return painted;
}
