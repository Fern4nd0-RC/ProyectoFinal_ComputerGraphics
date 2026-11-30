// @ts-check
import { createLine, createCircle, createRect, createPolygon } from '../model/shapes.js';
import { applyToPoint, invert } from '../core/math/matrix3.js';

/**
 * CONTROLADOR de herramientas de trazo: máquina de estados que traduce clics
 * del lienzo en operaciones del modelo.
 *
 * select  → clic sobre el contorno de una figura
 * line    → clic inicio, clic fin
 * circle  → clic centro, clic en la circunferencia
 * rect    → clic esquina, clic esquina opuesta
 * polygon → clic por vértice; cerrar con Enter o clic sobre el primer vértice
 * fill    → clic dentro de la figura seleccionada
 * clip    → clic esquina, clic esquina opuesta → define y activa la ventana de recorte
 *
 * @typedef {import('../core/math/matrix3.js').Point} Point
 * @typedef {'select' | 'line' | 'circle' | 'rect' | 'polygon' | 'fill' | 'clip'} Tool
 */

/** @type {Record<Tool, string>} */
const HINTS = {
  select: 'Haz clic sobre el contorno de una figura para seleccionarla. Supr la elimina.',
  line: 'Clic en el punto inicial y luego en el final. Esc cancela.',
  circle: 'Clic en el centro y luego sobre la circunferencia.',
  rect: 'Clic en una esquina y luego en la opuesta.',
  polygon: 'Clic por vértice. Enter o clic sobre el primer vértice para cerrar.',
  fill: 'Selecciona una figura cerrada y haz clic dentro de ella.',
  clip: 'Clic en una esquina de la ventana de recorte y luego en la opuesta.',
};

const SNAP = 3; // tolerancia en unidades de mundo

export class ToolController {
  /** @type {Tool} */ tool = 'select';
  /** @type {Point[]} */ points = [];
  /** @type {Point | null} */ cursor = null;

  /**
   * @param {{
   *   scene: import('../model/SceneModel.js').SceneModel,
   *   settings: import('../model/SettingsModel.js').SettingsModel,
   *   status: import('../view/StatusView.js').StatusView,
   *   sidebar: import('../view/SidebarView.js').SidebarView,
   *   renderCanvas: () => void,
   * }} deps
   */
  constructor(deps) {
    this.deps = deps;
  }

  /** @param {string} tool */
  setTool(tool) {
    if (!(tool in HINTS)) return;
    this.tool = /** @type {Tool} */ (tool);
    this.points = [];
    this.deps.sidebar.setTool(tool);
    this.deps.status.renderHint(HINTS[this.tool]);
    this.deps.renderCanvas();
  }

  cancel() {
    if (!this.points.length) return;
    this.points = [];
    this.deps.renderCanvas();
  }

  /** Figura en construcción, para que la vista la dibuje. */
  get preview() {
    const pts = this.points, c = this.cursor;
    if (!pts.length || !c) return null;
    switch (this.tool) {
      case 'line': return { type: 'line', points: [pts[0], c] };
      case 'circle': return { type: 'circle', points: [pts[0]], radius: dist(pts[0], c) };
      case 'rect':
      case 'clip': return { type: 'rect', points: [pts[0], { x: c.x, y: pts[0].y }, c, { x: pts[0].x, y: c.y }] };
      case 'polygon': return { type: 'polygon', points: [...pts, c] };
      default: return null;
    }
  }

  /** @param {Point} world */
  pointerDown(world) {
    const { scene, settings, status } = this.deps;
    const stroke = settings.values.strokeColor;

    switch (this.tool) {
      case 'select': {
        const hit = scene.hitTest(world, SNAP);
        scene.select(hit ? hit.id : null);
        break;
      }
      case 'line':
      case 'circle':
      case 'rect':
      case 'clip': {
        if (!this.points.length) { this.points = [world]; this.deps.renderCanvas(); break; }
        const a = this.points[0];
        this.points = [];
        if (a.x === world.x && a.y === world.y) { this.deps.renderCanvas(); break; }
        if (this.tool === 'line') scene.addShape(createLine(a, world, stroke));
        else if (this.tool === 'circle') scene.addShape(createCircle(a, Math.round(dist(a, world)), stroke));
        else if (this.tool === 'rect') scene.addShape(createRect(a, world, stroke));
        else {
          scene.setClip({
            enabled: true,
            xmin: Math.min(a.x, world.x), xmax: Math.max(a.x, world.x),
            ymin: Math.min(a.y, world.y), ymax: Math.max(a.y, world.y),
          });
        }
        break;
      }
      case 'polygon': {
        if (this.points.length >= 3 && dist(this.points[0], world) <= SNAP) { this.closePolygon(); break; }
        this.points.push(world);
        this.deps.renderCanvas();
        break;
      }
      case 'fill': {
        const shape = scene.selected;
        if (!shape || shape.type === 'line') {
          status.toast('Primero selecciona un círculo o polígono con la herramienta <b>Seleccionar</b>.', 'warning');
          break;
        }
        // La semilla se guarda en coordenadas locales para que siga a la figura.
        const seed = applyToPoint(invert(shape.matrix), world);
        scene.setFill(shape.id, seed, settings.values.fillColor);
        break;
      }
    }
  }

  /** @param {Point} world */
  pointerMove(world) {
    this.cursor = world;
    this.deps.status.renderCoords(world);
    if (this.points.length) this.deps.renderCanvas();
  }

  /** @param {KeyboardEvent} e @returns {boolean} true si se consumió la tecla */
  keyDown(e) {
    if (e.key === 'Escape') { this.cancel(); return true; }
    if (e.key === 'Enter' && this.tool === 'polygon') { this.closePolygon(); return true; }
    return false;
  }

  closePolygon() {
    if (this.points.length < 3) return;
    const pts = this.points;
    this.points = [];
    this.deps.scene.addShape(createPolygon(pts, this.deps.settings.values.strokeColor));
  }
}

/** @param {Point} a @param {Point} b */
function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}
