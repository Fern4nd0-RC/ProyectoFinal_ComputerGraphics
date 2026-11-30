// @ts-check
import { multiply, translation, scaling, applyToPoint } from './math/matrix3.js';

/**
 * Transformación mundo ↔ dispositivo.
 *
 * Mundo: plano cartesiano, origen al centro del lienzo, eje Y hacia arriba,
 *        1 unidad = 1 píxel lógico.
 * Dispositivo: índices del framebuffer, origen arriba-izquierda, Y hacia abajo.
 *
 *   worldToDevice = T(cx, cy) · S(1, -1)
 *   deviceToWorld = S(1, -1) · T(-cx, -cy)     (la inversa)
 *
 * Es la "transformación de ventana a puerto de visión" del temario,
 * expresada como matriz homogénea.
 */
export class Viewport {
  /** @param {number} width @param {number} height  tamaño del framebuffer */
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.cx = Math.floor(width / 2);
    this.cy = Math.floor(height / 2);
    this.worldToDevice = multiply(translation(this.cx, this.cy), scaling(1, -1));
    this.deviceToWorld = multiply(scaling(1, -1), translation(-this.cx, -this.cy));
  }

  /** Mundo → píxel entero del framebuffer. @param {import('./math/matrix3.js').Point} p */
  toDevice(p) {
    const q = applyToPoint(this.worldToDevice, p);
    return { x: Math.round(q.x), y: Math.round(q.y) };
  }

  /** @param {import('./math/matrix3.js').Point} p */
  toWorld(p) {
    return applyToPoint(this.deviceToWorld, p);
  }

  /** Límites visibles en coordenadas de mundo. */
  worldBounds() {
    const a = this.toWorld({ x: 0, y: 0 });
    const b = this.toWorld({ x: this.width - 1, y: this.height - 1 });
    return { xmin: a.x, xmax: b.x, ymin: b.y, ymax: a.y };
  }
}
