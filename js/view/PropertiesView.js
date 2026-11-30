// @ts-check
/**
 * VISTA del panel derecho: transformaciones, inspector de matrices y
 * ventana de recorte.
 *
 * @typedef {'translate' | 'rotate' | 'scale' | 'reflect'} TransformOp
 * @typedef {{ dx: number, dy: number, theta: number, sx: number, sy: number,
 *             px: number, py: number, axis: 'x' | 'y' | 'origin' | 'y=x' }} TransformParams
 * @typedef {import('../model/SceneModel.js').ClipState} ClipState
 */
export class PropertiesView {
  constructor() {
    this.$ = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ (document.getElementById(id));
    this.selectedName = /** @type {HTMLElement} */ (document.getElementById('selected-name'));
    this.inspector = /** @type {HTMLElement} */ (document.getElementById('matrix-inspector'));
    this.clipForm = /** @type {HTMLFormElement} */ (document.getElementById('clip-form'));
    this.clipReport = /** @type {HTMLElement} */ (document.getElementById('clip-report'));

    const theta = this.$('t-theta');
    theta.addEventListener('input', () => {
      /** @type {HTMLElement} */ (document.getElementById('t-theta-out')).textContent = `${theta.value}°`;
    });
  }

  // ------------------------------------------------------------ eventos
  /** @param {(op: TransformOp, params: TransformParams) => void} handler */
  onTransform(handler) {
    document.querySelectorAll('[data-op]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handler(/** @type {TransformOp} */ (/** @type {HTMLElement} */ (btn).dataset.op), this.#readParams());
      });
    });
  }

  /** @param {() => void} handler */
  onUseCentroid(handler) {
    document.getElementById('btn-centroid')?.addEventListener('click', handler);
  }

  /** @param {(clip: ClipState) => void} handler */
  onClipChange(handler) {
    this.clipForm.addEventListener('change', () => handler(this.#readClip()));
    this.clipForm.addEventListener('submit', (e) => e.preventDefault());
  }

  // ------------------------------------------------------------ render
  /** @param {{ name: string } | null} shape */
  renderSelection(shape) {
    this.selectedName.textContent = shape ? shape.name : 'ninguna';
    document.querySelectorAll('[data-op], #btn-centroid').forEach((b) => {
      /** @type {HTMLButtonElement} */ (b).disabled = !shape;
    });
  }

  /** @param {number} x @param {number} y */
  setPivot(x, y) {
    this.$('t-px').value = String(Math.round(x));
    this.$('t-py').value = String(Math.round(y));
  }

  /** @param {ClipState} clip */
  renderClip(clip) {
    this.$('clip-enabled').checked = clip.enabled;
    this.$('clip-xmin').value = String(clip.xmin);
    this.$('clip-xmax').value = String(clip.xmax);
    this.$('clip-ymin').value = String(clip.ymin);
    this.$('clip-ymax').value = String(clip.ymax);
  }

  /**
   * Tabla de códigos de región por arista.
   * @param {{ message?: string, shapeName?: string, trivialAccept?: number, trivialReject?: number,
   *           rows?: import('../controller/ClipController.js').ClipRow[] }} r
   */
  renderClipReport(r) {
    if (r.message || !r.rows) {
      this.clipReport.innerHTML = `<p class="small text-body-secondary mb-0">${r.message ?? ''}</p>`;
      return;
    }
    const badge = {
      aceptado: 'text-bg-success', rechazado: 'text-bg-danger', recortado: 'text-bg-warning',
    };
    const rows = r.rows.map((e) => `
      <tr>
        <td>${e.edge}</td>
        <td class="font-monospace">${e.c0}</td>
        <td class="font-monospace">${e.c1}</td>
        <td class="font-monospace">${e.and}</td>
        <td><span class="badge ${badge[e.status]} fw-normal">${e.status}</span></td>
      </tr>`).join('');
    this.clipReport.innerHTML = `
      <div class="small text-body-secondary mb-1">Códigos de región (TBRL) · ${r.shapeName}</div>
      <div class="table-responsive">
        <table class="table table-sm table-borderless align-middle small mb-1">
          <thead class="text-body-secondary"><tr><th>#</th><th>P₀</th><th>P₁</th><th>P₀ ∧ P₁</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="small text-body-secondary">
        Aceptación trivial (P₀ ∨ P₁ = 0000): ${r.trivialAccept} · Rechazo trivial (P₀ ∧ P₁ ≠ 0000): ${r.trivialReject}
      </div>`;
  }

  /**
   * @param {{ applied?: number[], label?: string, accumulated?: number[] }} data
   */
  renderMatrices(data) {
    const parts = [];
    if (data.applied) parts.push(matrixBlock(`Matriz aplicada${data.label ? ` · ${data.label}` : ''}`, data.applied));
    if (data.accumulated) parts.push(matrixBlock('Matriz acumulada de la figura', data.accumulated));
    if (!parts.length) parts.push('<p class="small text-body-secondary mb-0">Selecciona una figura para ver su matriz.</p>');
    this.inspector.innerHTML = `<div class="vstack gap-3">${parts.join('')}</div>`;
  }

  // ------------------------------------------------------------ privado
  /** @returns {TransformParams} */
  #readParams() {
    const n = (/** @type {string} */ id) => Number(this.$(id).value) || 0;
    return {
      dx: n('t-dx'), dy: n('t-dy'), theta: n('t-theta'),
      sx: n('t-sx'), sy: n('t-sy'), px: n('t-px'), py: n('t-py'),
      axis: /** @type {any} */ (this.$('t-axis').value),
    };
  }

  /** @returns {ClipState} */
  #readClip() {
    const n = (/** @type {string} */ id) => Number(this.$(id).value) || 0;
    const [x0, x1, y0, y1] = [n('clip-xmin'), n('clip-xmax'), n('clip-ymin'), n('clip-ymax')];
    return {
      enabled: this.$('clip-enabled').checked,
      xmin: Math.min(x0, x1), xmax: Math.max(x0, x1),
      ymin: Math.min(y0, y1), ymax: Math.max(y0, y1),
    };
  }
}

/** @param {number} v */
const fmt = (v) => {
  const r = Math.abs(v) < 1e-10 ? 0 : v;
  return Number.isInteger(r) ? String(r) : r.toFixed(3);
};

/** @param {string} caption @param {number[]} m */
function matrixBlock(caption, m) {
  const rows = [0, 1, 2].map((r) =>
    `<tr>${[0, 1, 2].map((c) => `<td>${fmt(m[r * 3 + c])}</td>`).join('')}</tr>`).join('');
  return `<div><div class="small text-body-secondary mb-1">${caption}</div><table class="matrix">${rows}</table></div>`;
}
