// @ts-check
/**
 * Exporta el framebuffer a SVG píxel por píxel.
 *
 * No se reconstruyen las figuras como <line> o <circle>: el navegador las
 * rasterizaría con su propio algoritmo y antialiasing. Aquí se exportan los
 * píxeles que calcularon Bresenham, punto medio y Flood Fill, así que el SVG
 * es idéntico a lo que se ve en el lienzo y sigue siendo vectorial (escala
 * sin perder nitidez).
 *
 * Para que el archivo sea pequeño:
 *   1. El color más frecuente se toma como fondo y se pinta con un solo <rect>.
 *   2. Cada fila se recorre agrupando píxeles consecutivos del mismo color
 *      (codificación por longitud de racha, run-length encoding).
 *   3. Todas las rachas de un color forman un único <path>.
 *
 * No depende del DOM: se puede probar con Node.
 *
 * @typedef {import('../framebuffer.js').Framebuffer} Framebuffer
 */

/** @param {number} n */
const hex2 = (n) => n.toString(16).padStart(2, '0');

/** @param {Uint8ClampedArray} d @param {number} i índice del canal R */
const colorAt = (d, i) => `#${hex2(d[i])}${hex2(d[i + 1])}${hex2(d[i + 2])}`;

/** Color más frecuente del framebuffer. @param {Framebuffer} fb */
function dominantColor(fb) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (let i = 0; i < fb.data.length; i += 4) {
    const c = colorAt(fb.data, i);
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  let best = '#ffffff', max = -1;
  for (const [c, n] of counts) if (n > max) { best = c; max = n; }
  return best;
}

/**
 * @param {Framebuffer} fb
 * @param {{ pixelSize?: number }} [options] tamaño en pantalla de cada píxel lógico
 * @returns {string} documento SVG completo
 */
export function framebufferToSVG(fb, { pixelSize = 1 } = {}) {
  const background = dominantColor(fb);
  /** @type {Map<string, string[]>} color → segmentos de path */
  const runs = new Map();

  for (let y = 0; y < fb.height; y++) {
    let x = 0;
    while (x < fb.width) {
      const color = colorAt(fb.data, (y * fb.width + x) * 4);
      let end = x + 1;
      while (end < fb.width && colorAt(fb.data, (y * fb.width + end) * 4) === color) end++;
      if (color !== background) {
        const len = end - x;
        if (!runs.has(color)) runs.set(color, []);
        /** @type {string[]} */ (runs.get(color)).push(`M${x} ${y}h${len}v1h-${len}z`);
      }
      x = end;
    }
  }

  const paths = [...runs].map(([color, d]) => `  <path fill="${color}" d="${d.join('')}"/>`);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fb.width * pixelSize}" height="${fb.height * pixelSize}"`
      + ` viewBox="0 0 ${fb.width} ${fb.height}" shape-rendering="crispEdges">`,
    `  <rect width="${fb.width}" height="${fb.height}" fill="${background}"/>`,
    ...paths,
    '</svg>',
    '',
  ].join('\n');
}
