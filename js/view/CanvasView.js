// @ts-check
import { Framebuffer } from '../core/framebuffer.js';
import { Viewport } from '../core/viewport.js';
import { renderScene } from './SceneRenderer.js';
import { framebufferToSVG } from '../core/export/svg.js';

/**
 * VISTA del lienzo. Dueña del <canvas>, del framebuffer y del viewport.
 * - render(): dibuja el estado que le pasa el controlador.
 * - onPointerDown / onPointerMove: reporta clics y movimientos ya convertidos
 *   a coordenadas de mundo. No decide qué hacer con ellos.
 *
 * @typedef {import('../core/math/matrix3.js').Point} Point
 * @typedef {import('./SceneRenderer.js').Preview} Preview
 */
export class CanvasView {
  static WIDTH = 960;
  static HEIGHT = 600;

  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
    this.offscreen = document.createElement('canvas');
    this.pixelSize = 0;
    this.fb = new Framebuffer(1, 1);
    this.viewport = new Viewport(1, 1);
  }

  /** Recrea framebuffer y viewport para un nuevo tamaño de píxel. @param {number} pixelSize */
  setPixelSize(pixelSize) {
    if (pixelSize === this.pixelSize) return;
    this.pixelSize = pixelSize;
    this.canvas.width = CanvasView.WIDTH;
    this.canvas.height = CanvasView.HEIGHT;
    const w = Math.floor(CanvasView.WIDTH / pixelSize);
    const h = Math.floor(CanvasView.HEIGHT / pixelSize);
    this.fb = new Framebuffer(w, h);
    this.viewport = new Viewport(w, h);
  }

  /**
   * @param {Readonly<import('../model/SceneModel.js').SceneState>} scene
   * @param {Readonly<import('../model/SettingsModel.js').Settings>} settings
   * @param {Preview | null} preview
   */
  render(scene, settings, preview) {
    this.setPixelSize(settings.pixelSize);
    renderScene({ fb: this.fb, viewport: this.viewport, scene, showAxes: settings.showAxes, preview });
    this.#present();
    if (settings.showGrid && this.pixelSize >= 4) this.#drawPixelGrid();
  }

  /** @param {(world: Point) => void} handler */
  onPointerDown(handler) {
    this.canvas.addEventListener('pointerdown', (e) => {
      // Quita el foco de cualquier control para que los atajos de teclado funcionen
      /** @type {HTMLElement | null} */ (document.activeElement)?.blur();
      handler(this.#toWorld(e));
    });
  }

  /** @param {(world: Point) => void} handler */
  onPointerMove(handler) {
    this.canvas.addEventListener('pointermove', (e) => handler(this.#toWorld(e)));
  }

  /** Descarga el contenido visible como PNG. @param {string} [filename] */
  exportPNG(filename = 'graficad-escena.png') {
    this.canvas.toBlob((blob) => { if (blob) CanvasView.#download(blob, filename); }, 'image/png');
  }

  /**
   * Descarga la escena como SVG con los píxeles del framebuffer (sin la
   * cuadrícula, que no forma parte de la escena). @param {string} [filename]
   */
  exportSVG(filename = 'graficad-escena.svg') {
    const svg = framebufferToSVG(this.fb, { pixelSize: this.pixelSize });
    CanvasView.#download(new Blob([svg], { type: 'image/svg+xml' }), filename);
  }

  // ------------------------------------------------------------------ privado
  /** @param {Blob} blob @param {string} filename */
  static #download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    a.click();
    URL.revokeObjectURL(url);
  }

  /** Copia el framebuffer al canvas ampliando cada píxel lógico sin suavizado. */
  #present() {
    const { fb, offscreen, ctx } = this;
    offscreen.width = fb.width;
    offscreen.height = fb.height;
    const offCtx = /** @type {CanvasRenderingContext2D} */ (offscreen.getContext('2d'));
    offCtx.putImageData(new ImageData(fb.data, fb.width, fb.height), 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offscreen, 0, 0, fb.width * this.pixelSize, fb.height * this.pixelSize);
  }

  /** Cuadrícula sobre el canvas visible (no forma parte del framebuffer). */
  #drawPixelGrid() {
    const { ctx, fb, pixelSize: ps } = this;
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= fb.width; x++) { ctx.moveTo(x * ps + 0.5, 0); ctx.lineTo(x * ps + 0.5, fb.height * ps); }
    for (let y = 0; y <= fb.height; y++) { ctx.moveTo(0, y * ps + 0.5); ctx.lineTo(fb.width * ps, y * ps + 0.5); }
    ctx.stroke();
    ctx.restore();
  }

  /** Evento → píxel lógico → coordenadas de mundo enteras. @param {MouseEvent} e */
  #toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = this.canvas.width / rect.width, sy = this.canvas.height / rect.height;
    const device = {
      x: Math.floor(((e.clientX - rect.left) * sx) / this.pixelSize),
      y: Math.floor(((e.clientY - rect.top) * sy) / this.pixelSize),
    };
    const w = this.viewport.toWorld(device);
    return { x: Math.round(w.x), y: Math.round(w.y) };
  }
}
