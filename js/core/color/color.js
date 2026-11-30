// @ts-check
/**
 * Modelos de color RGB y HSL.
 *
 * RGB: cubo de color aditivo, cada canal en 0..255.
 * HSL: cono doble. H = tono en grados [0, 360), S = saturación [0, 1],
 *      L = luminosidad [0, 1] (0 negro, 0.5 color puro, 1 blanco).
 *
 * @typedef {import('../framebuffer.js').RGBA} RGBA
 */

/** @param {string} hex "#rrggbb" @returns {RGBA} */
export function hexToRgb(hex) {
  const v = hex.replace('#', '');
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16), 255];
}

/** @param {number[]} rgb @returns {string} */
export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}

/**
 * RGB → HSL.
 *
 *   r', g', b' = r/255, g/255, b/255
 *   max, min   = máximo y mínimo de los tres;  Δ = max − min
 *   L = (max + min) / 2
 *   S = 0                       si Δ = 0 (gris)
 *       Δ / (max + min)         si L ≤ 0.5
 *       Δ / (2 − max − min)     si L > 0.5
 *   H = 60° · ((g' − b')/Δ mod 6)   si max = r'
 *       60° · ((b' − r')/Δ + 2)     si max = g'
 *       60° · ((r' − g')/Δ + 4)     si max = b'
 *
 * @param {number} r @param {number} g @param {number} b  (0..255)
 * @returns {{h: number, s: number, l: number}}
 */
export function rgbToHsl(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) return { h: 0, s: 0, l };

  const s = l <= 0.5 ? delta / (max + min) : delta / (2 - max - min);
  let h;
  if (max === rn) h = ((gn - bn) / delta) % 6;
  else if (max === gn) h = (bn - rn) / delta + 2;
  else h = (rn - gn) / delta + 4;
  h *= 60;
  if (h < 0) h += 360;

  return { h, s, l };
}

/**
 * HSL → RGB.
 *
 *   C = (1 − |2L − 1|) · S          croma
 *   X = C · (1 − |(H/60°) mod 2 − 1|)
 *   m = L − C/2
 *   (r', g', b') según el sector de 60° de H:
 *     [0,60): (C,X,0)  [60,120): (X,C,0)  [120,180): (0,C,X)
 *     [180,240): (0,X,C)  [240,300): (X,0,C)  [300,360): (C,0,X)
 *   (r, g, b) = ((r'+m)·255, (g'+m)·255, (b'+m)·255)
 *
 * @param {number} h grados @param {number} s 0..1 @param {number} l 0..1
 * @returns {[number, number, number]}
 */
export function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let rp, gp, bp;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return [
    Math.round((rp + m) * 255),
    Math.round((gp + m) * 255),
    Math.round((bp + m) * 255),
  ];
}
