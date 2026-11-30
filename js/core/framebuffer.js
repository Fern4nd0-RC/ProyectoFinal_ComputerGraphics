// @ts-check
/**
 * Framebuffer propio: un arreglo RGBA de "píxeles lógicos".
 * Todo el dibujo de primitivas escribe aquí con setPixel(); la vista
 * (CanvasView) solo copia este búfer al <canvas>. Así ningún trazo pasa por el
 * rasterizador del navegador ni recibe antialiasing, y el Flood Fill encuentra
 * bordes "duros".
 *
 * No depende del DOM: se puede probar con Node.
 * Coordenadas de dispositivo: (0,0) arriba a la izquierda, Y crece hacia abajo.
 *
 * @typedef {[number, number, number, number]} RGBA  valores 0..255
 */

export class Framebuffer {
  /**
   * @param {number} width  ancho en píxeles lógicos
   * @param {number} height alto en píxeles lógicos
   */
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  /** @param {number} x @param {number} y */
  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  /** @param {number} x @param {number} y @param {RGBA} color */
  setPixel(x, y, color) {
    if (!this.inBounds(x, y)) return;
    const i = (y * this.width + x) * 4;
    this.data[i] = color[0];
    this.data[i + 1] = color[1];
    this.data[i + 2] = color[2];
    this.data[i + 3] = color[3];
  }

  /**
   * @param {number} x @param {number} y
   * @returns {RGBA | null} null si está fuera del framebuffer
   */
  getPixel(x, y) {
    if (!this.inBounds(x, y)) return null;
    const i = (y * this.width + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  /** @param {RGBA} color */
  clear(color) {
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = color[0];
      this.data[i + 1] = color[1];
      this.data[i + 2] = color[2];
      this.data[i + 3] = color[3];
    }
  }
}

/** @param {RGBA | null} a @param {RGBA | null} b */
export function colorsEqual(a, b) {
  if (!a || !b) return false;
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}
