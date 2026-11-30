// @ts-check
import { hexToRgb, rgbToHex, rgbToHsl, hslToRgb } from '../core/color/color.js';
import { ToolController } from './ToolController.js';
import { TransformController } from './TransformController.js';
import { ClipController } from './ClipController.js';

/**
 * CONTROLADOR principal. Conecta modelos y vistas:
 *
 *   Vista ──(evento del usuario)──► Controlador ──(operación)──► Modelo
 *     ▲                                                            │
 *     └──────────── render(estado) ◄── Controlador ◄──('change')───┘
 *
 * Las vistas nunca modifican el modelo y el modelo nunca toca el DOM.
 */
export class AppController {
  /** @type {'strokeColor' | 'fillColor'} color que editan los deslizadores HSL */
  #hslTarget = 'strokeColor';
  /**
   * Último HSL elegido con los deslizadores. Al pasar a RGB de 8 bits se pierde
   * precisión (y con L = 0 o 1 el tono se indetermina); se conserva para que
   * los deslizadores no "salten" mientras el usuario los mueve.
   * @type {{ target: string, hex: string, hsl: {h: number, s: number, l: number} } | null}
   */
  #hslCache = null;

  /**
   * @param {{
   *   scene: import('../model/SceneModel.js').SceneModel,
   *   settings: import('../model/SettingsModel.js').SettingsModel,
   *   canvas: import('../view/CanvasView.js').CanvasView,
   *   navbar: import('../view/NavbarView.js').NavbarView,
   *   sidebar: import('../view/SidebarView.js').SidebarView,
   *   properties: import('../view/PropertiesView.js').PropertiesView,
   *   status: import('../view/StatusView.js').StatusView,
   * }} mv
   */
  constructor(mv) {
    this.mv = mv;
    this.tools = new ToolController({
      scene: mv.scene, settings: mv.settings, status: mv.status, sidebar: mv.sidebar,
      renderCanvas: () => this.renderCanvas(),
    });
    this.transforms = new TransformController({
      scene: mv.scene, properties: mv.properties, status: mv.status,
    });
    this.clipping = new ClipController({ scene: mv.scene, properties: mv.properties });
  }

  start() {
    const { scene, settings, canvas, navbar, sidebar } = this.mv;

    // Modelo → Vista
    scene.addEventListener('change', () => this.render());
    settings.addEventListener('change', () => this.render());

    // Vista → Controlador → Modelo
    canvas.onPointerDown((p) => this.tools.pointerDown(p));
    canvas.onPointerMove((p) => this.tools.pointerMove(p));

    navbar.onUndo(() => scene.undo());
    navbar.onRedo(() => scene.redo());
    navbar.onClear(() => scene.clear());
    navbar.onExport((format) => (format === 'svg' ? canvas.exportSVG() : canvas.exportPNG()));

    sidebar.onToolChange((t) => this.tools.setTool(t));
    sidebar.onStrokeColorChange((hex) => settings.set('strokeColor', hex));
    sidebar.onFillColorChange((hex) => settings.set('fillColor', hex));
    sidebar.onHslTargetChange((t) => { this.#hslTarget = t; this.render(); });
    sidebar.onHslInput((hsl) => {
      const hex = rgbToHex(hslToRgb(hsl.h, hsl.s, hsl.l));
      this.#hslCache = { target: this.#hslTarget, hex, hsl };
      settings.set(this.#hslTarget, hex);
    });
    sidebar.onPixelSizeChange((n) => settings.set('pixelSize', n));
    sidebar.onGridToggle((on) => settings.set('showGrid', on));
    sidebar.onAxesToggle((on) => settings.set('showAxes', on));
    sidebar.onShapeAction((id) => scene.select(id), (id) => scene.removeShape(id));

    window.addEventListener('keydown', (e) => this.#onKey(e));

    this.tools.setTool('select');
    this.render();
  }

  /** Redibuja todas las vistas a partir del estado de los modelos. */
  render() {
    const { scene, settings, navbar, sidebar, properties } = this.mv;
    this.renderCanvas();
    navbar.render({ canUndo: scene.canUndo, canRedo: scene.canRedo, hasShapes: scene.shapes.length > 0 });
    sidebar.renderSettings(settings.values);
    sidebar.renderShapes(scene.shapes, scene.selectedId);
    this.#renderColor();
    properties.renderSelection(scene.selected);
    this.transforms.renderInspector();
    this.clipping.render();
  }

  /** Solo el lienzo (se usa en cada movimiento del ratón mientras se traza). */
  renderCanvas() {
    const { scene, settings, canvas } = this.mv;
    canvas.render(scene.state, settings.values, this.tools.preview);
  }

  /** Deslizadores HSL y lectura RGB/HSL del color que se está editando. */
  #renderColor() {
    const hex = this.mv.settings.values[this.#hslTarget];
    const [r, g, b] = hexToRgb(hex);
    const cache = this.#hslCache;
    const hsl = cache && cache.target === this.#hslTarget && cache.hex === hex ? cache.hsl : rgbToHsl(r, g, b);
    this.mv.sidebar.renderHsl(hsl);
    this.mv.sidebar.renderColorReadout(
      `${hex.toUpperCase()} · RGB(${r}, ${g}, ${b}) · HSL(${Math.round(hsl.h)}°, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%)`,
    );
  }

  /** Atajos de teclado. @param {KeyboardEvent} e */
  #onKey(e) {
    // Solo los campos donde se escribe bloquean los atajos (no deslizadores ni casillas)
    const el = /** @type {HTMLElement} */ (e.target);
    const typing = el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' ||
      (el instanceof HTMLInputElement && ['text', 'number', 'search'].includes(el.type));
    if (typing) return;
    const { scene } = this.mv;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (mod && key === 'z' && !e.shiftKey) { e.preventDefault(); scene.undo(); return; }
    if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); scene.redo(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && scene.selected) {
      e.preventDefault();
      scene.removeShape(scene.selected.id);
      return;
    }
    if (this.tools.keyDown(e)) return;

    /** @type {Record<string, string>} */
    const shortcuts = { v: 'select', l: 'line', c: 'circle', r: 'rect', p: 'polygon', f: 'fill', w: 'clip' };
    if (!mod && shortcuts[key]) this.tools.setTool(shortcuts[key]);
  }
}
