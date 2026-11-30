// @ts-check
import { multiply } from '../core/math/matrix3.js';
import { distanceTo, syncIds } from './shapes.js';
import { History } from './History.js';

/**
 * MODELO principal: figuras, selección y ventana de recorte.
 *
 * - Es la única fuente de verdad de la escena.
 * - No conoce el DOM ni las vistas: notifica cambios con el evento 'change'
 *   (patrón Observer sobre EventTarget). event.detail.reason indica qué pasó.
 * - Las operaciones que modifican la escena pasan por #mutate(), que guarda
 *   una instantánea en el historial antes del cambio. La selección no se
 *   registra en el historial.
 *
 * @typedef {import('./shapes.js').Shape} Shape
 * @typedef {import('../core/math/matrix3.js').Mat3} Mat3
 * @typedef {import('../core/math/matrix3.js').Point} Point
 * @typedef {{enabled: boolean, xmin: number, ymin: number, xmax: number, ymax: number}} ClipState
 * @typedef {{shapes: Shape[], selectedId: number | null, clip: ClipState}} SceneState
 */
export class SceneModel extends EventTarget {
  /** @type {SceneState} */
  #state = {
    shapes: [],
    selectedId: null,
    clip: { enabled: false, xmin: -60, ymin: -40, xmax: 60, ymax: 40 },
  };

  /** @type {History<SceneState>} */
  #history = new History();

  // ---------------------------------------------------------------- lectura
  /** @returns {Readonly<SceneState>} */
  get state() { return this.#state; }
  get shapes() { return this.#state.shapes; }
  get selectedId() { return this.#state.selectedId; }
  get clip() { return this.#state.clip; }
  get canUndo() { return this.#history.canUndo; }
  get canRedo() { return this.#history.canRedo; }

  /** @returns {Shape | null} */
  get selected() {
    return this.#state.shapes.find((s) => s.id === this.#state.selectedId) ?? null;
  }

  /** @param {number} id */
  find(id) {
    return this.#state.shapes.find((s) => s.id === id) ?? null;
  }

  /**
   * Figura más cercana al punto dentro de la tolerancia (unidades de mundo).
   * @param {Point} p @param {number} tolerance
   */
  hitTest(p, tolerance) {
    let best = null, bestD = tolerance;
    for (const s of this.#state.shapes) {
      const d = distanceTo(s, p);
      if (d <= bestD) { best = s; bestD = d; }
    }
    return best;
  }

  // ------------------------------------------------------------ mutaciones
  /** @param {Shape} shape */
  addShape(shape) {
    this.#mutate('add', (s) => {
      s.shapes.push(shape);
      s.selectedId = shape.id;
    });
  }

  /** @param {number} id */
  removeShape(id) {
    this.#mutate('remove', (s) => {
      s.shapes = s.shapes.filter((sh) => sh.id !== id);
      if (s.selectedId === id) s.selectedId = null;
    });
  }

  clear() {
    if (!this.#state.shapes.length) return;
    this.#mutate('clear', (s) => { s.shapes = []; s.selectedId = null; });
  }

  /**
   * Premultiplica la matriz de la figura: M_nueva = M · M_anterior.
   * @param {number} id @param {Mat3} m
   */
  transformShape(id, m) {
    this.#mutate('transform', (s) => {
      const shape = s.shapes.find((sh) => sh.id === id);
      if (shape) shape.matrix = multiply(m, shape.matrix);
    });
  }

  /**
   * @param {number} id @param {Point} seedLocal semilla en coordenadas locales
   * @param {string} color "#rrggbb"
   */
  setFill(id, seedLocal, color) {
    this.#mutate('fill', (s) => {
      const shape = s.shapes.find((sh) => sh.id === id);
      if (shape) shape.fill = { seed: seedLocal, color };
    });
  }

  /** @param {ClipState} clip */
  setClip(clip) {
    this.#mutate('clip', (s) => { s.clip = { ...clip }; });
  }

  /** Cambia la selección sin registrar historial. @param {number | null} id */
  select(id) {
    if (id === this.#state.selectedId) return;
    this.#state.selectedId = id;
    this.#emit('select');
  }

  undo() {
    const prev = this.#history.undo(this.#snapshot());
    if (prev) this.#restore(prev, 'undo');
  }

  redo() {
    const next = this.#history.redo(this.#snapshot());
    if (next) this.#restore(next, 'redo');
  }

  // --------------------------------------------------------------- privado
  /** @param {string} reason @param {(s: SceneState) => void} fn */
  #mutate(reason, fn) {
    this.#history.record(this.#snapshot());
    fn(this.#state);
    this.#emit(reason);
  }

  #snapshot() {
    return structuredClone(this.#state);
  }

  /** @param {SceneState} snap @param {string} reason */
  #restore(snap, reason) {
    this.#state = structuredClone(snap);
    syncIds(this.#state.shapes);
    this.#emit(reason);
  }

  /** @param {string} reason */
  #emit(reason) {
    this.dispatchEvent(new CustomEvent('change', { detail: { reason } }));
  }
}
