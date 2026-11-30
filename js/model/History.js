// @ts-check
/**
 * Deshacer / Rehacer por instantáneas (patrón Memento). Como la escena es
 * vectorial (vértices + matrices), cada instantánea pesa muy poco.
 * @template T
 */
export class History {
  /** @param {number} [limit] */
  constructor(limit = 100) {
    this.limit = limit;
    /** @type {T[]} */ this.past = [];
    /** @type {T[]} */ this.future = [];
  }

  /** @param {T} snapshot estado ANTES del cambio */
  record(snapshot) {
    this.past.push(snapshot);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }

  /** @param {T} current estado actual @returns {T | null} estado a restaurar */
  undo(current) {
    const prev = this.past.pop();
    if (prev === undefined) return null;
    this.future.push(current);
    return prev;
  }

  /** @param {T} current @returns {T | null} */
  redo(current) {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(current);
    return next;
  }
}
