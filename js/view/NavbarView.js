// @ts-check
/**
 * VISTA de la barra superior: deshacer, rehacer, limpiar y exportar.
 */
export class NavbarView {
  constructor() {
    const btn = (/** @type {string} */ id) => /** @type {HTMLButtonElement} */ (document.getElementById(id));
    this.undoBtn = btn('btn-undo');
    this.redoBtn = btn('btn-redo');
    this.clearBtn = btn('btn-clear');
    this.exportPngBtn = btn('btn-export-png');
    this.exportSvgBtn = btn('btn-export-svg');
  }

  /** @param {() => void} handler */ onUndo(handler) { this.undoBtn.addEventListener('click', handler); }
  /** @param {() => void} handler */ onRedo(handler) { this.redoBtn.addEventListener('click', handler); }
  /** @param {() => void} handler */ onClear(handler) { this.clearBtn.addEventListener('click', handler); }
  /** @param {(format: 'png' | 'svg') => void} handler */
  onExport(handler) {
    this.exportPngBtn.addEventListener('click', () => handler('png'));
    this.exportSvgBtn.addEventListener('click', () => handler('svg'));
  }

  /** @param {{ canUndo: boolean, canRedo: boolean, hasShapes: boolean }} s */
  render({ canUndo, canRedo, hasShapes }) {
    this.undoBtn.disabled = !canUndo;
    this.redoBtn.disabled = !canRedo;
    this.clearBtn.disabled = !hasShapes;
  }
}
