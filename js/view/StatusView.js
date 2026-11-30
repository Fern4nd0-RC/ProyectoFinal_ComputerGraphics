// @ts-check
/**
 * VISTA de estado: coordenadas del cursor, ayuda de la herramienta activa
 * y notificaciones (toasts de Bootstrap).
 */
export class StatusView {
  constructor() {
    this.coords = /** @type {HTMLElement} */ (document.getElementById('status-coords'));
    this.hint = /** @type {HTMLElement} */ (document.getElementById('status-hint'));
    this.toasts = /** @type {HTMLElement} */ (document.getElementById('toast-container'));
  }

  /** @param {{x: number, y: number}} p */
  renderCoords(p) {
    this.coords.textContent = `x: ${p.x}, y: ${p.y}`;
  }

  /** @param {string} text */
  renderHint(text) {
    this.hint.textContent = text;
  }

  /**
   * Muestra una notificación temporal.
   * @param {string} message
   * @param {'primary' | 'success' | 'warning' | 'danger' | 'secondary'} [variant]
   */
  toast(message, variant = 'secondary') {
    const el = document.createElement('div');
    el.className = `toast align-items-center text-bg-${variant} border-0`;
    el.role = 'status';
    el.innerHTML = `
      <div class="d-flex">
        <div class="toast-body">${message}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button>
      </div>`;
    this.toasts.append(el);
    // `bootstrap` es global: lo define vendor/bootstrap/bootstrap.bundle.min.js
    const bs = /** @type {any} */ (window).bootstrap;
    const t = new bs.Toast(el, { delay: 3500 });
    el.addEventListener('hidden.bs.toast', () => el.remove());
    t.show();
  }
}
