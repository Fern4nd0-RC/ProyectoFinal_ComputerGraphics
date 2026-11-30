// @ts-check
import { typeLabel } from '../model/shapes.js';

/**
 * VISTA del panel izquierdo: herramientas, colores, opciones de vista y
 * lista de figuras. Expone métodos on*() para que el controlador se suscriba
 * y métodos render*() para pintar el estado que el controlador le entrega.
 *
 * @typedef {import('../model/shapes.js').Shape} Shape
 */
export class SidebarView {
  constructor() {
    const $ = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ (document.getElementById(id));
    this.toolbar = /** @type {HTMLElement} */ (document.getElementById('toolbar'));
    this.strokeInput = $('stroke-color');
    this.fillInput = $('fill-color');
    this.colorReadout = /** @type {HTMLElement} */ (document.getElementById('color-readout'));
    this.hslTarget = /** @type {HTMLElement} */ (document.getElementById('hsl-target'));
    this.hsl = { h: $('hsl-h'), s: $('hsl-s'), l: $('hsl-l') };
    this.hslOut = {
      h: /** @type {HTMLElement} */ (document.getElementById('hsl-h-out')),
      s: /** @type {HTMLElement} */ (document.getElementById('hsl-s-out')),
      l: /** @type {HTMLElement} */ (document.getElementById('hsl-l-out')),
    };
    this.pixelSizeSelect = /** @type {HTMLSelectElement} */ (/** @type {unknown} */ ($('pixel-size')));
    this.gridSwitch = $('show-grid');
    this.axesSwitch = $('show-axes');
    this.shapeList = /** @type {HTMLElement} */ (document.getElementById('shape-list'));
    this.shapeCount = /** @type {HTMLElement} */ (document.getElementById('shape-count'));
  }

  // ------------------------------------------------------------ eventos
  /** @param {(tool: string) => void} handler */
  onToolChange(handler) {
    this.toolbar.addEventListener('change', (e) => handler(/** @type {HTMLInputElement} */ (e.target).value));
  }

  /** @param {(hex: string) => void} handler */
  onStrokeColorChange(handler) {
    this.strokeInput.addEventListener('input', () => handler(this.strokeInput.value));
  }

  /** @param {(hex: string) => void} handler */
  onFillColorChange(handler) {
    this.fillInput.addEventListener('input', () => handler(this.fillInput.value));
  }

  /** @param {(target: 'strokeColor' | 'fillColor') => void} handler */
  onHslTargetChange(handler) {
    this.hslTarget.addEventListener('change', (e) => handler(/** @type {any} */ (/** @type {HTMLInputElement} */ (e.target).value)));
  }

  /** @param {(hsl: {h: number, s: number, l: number}) => void} handler */
  onHslInput(handler) {
    for (const input of Object.values(this.hsl)) {
      input.addEventListener('input', () => handler({
        h: Number(this.hsl.h.value),
        s: Number(this.hsl.s.value) / 100,
        l: Number(this.hsl.l.value) / 100,
      }));
    }
  }

  /** @param {(size: number) => void} handler */
  onPixelSizeChange(handler) {
    this.pixelSizeSelect.addEventListener('change', () => handler(Number(this.pixelSizeSelect.value)));
  }

  /** @param {(on: boolean) => void} handler */
  onGridToggle(handler) {
    this.gridSwitch.addEventListener('change', () => handler(this.gridSwitch.checked));
  }

  /** @param {(on: boolean) => void} handler */
  onAxesToggle(handler) {
    this.axesSwitch.addEventListener('change', () => handler(this.axesSwitch.checked));
  }

  /**
   * @param {(id: number) => void} onSelect
   * @param {(id: number) => void} onDelete
   */
  onShapeAction(onSelect, onDelete) {
    this.shapeList.addEventListener('click', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      const item = /** @type {HTMLElement | null} */ (target.closest('[data-id]'));
      if (!item) return;
      const id = Number(item.dataset.id);
      if (target.closest('[data-action=delete]')) onDelete(id);
      else onSelect(id);
    });
  }

  // ------------------------------------------------------------ render
  /** Marca la herramienta activa (p. ej. al cambiarla por teclado). @param {string} tool */
  setTool(tool) {
    const input = /** @type {HTMLInputElement | null} */ (this.toolbar.querySelector(`input[value="${tool}"]`));
    if (input) input.checked = true;
  }

  /** @param {Readonly<import('../model/SettingsModel.js').Settings>} s */
  renderSettings(s) {
    this.strokeInput.value = s.strokeColor;
    this.fillInput.value = s.fillColor;
    this.pixelSizeSelect.value = String(s.pixelSize);
    this.gridSwitch.checked = s.showGrid;
    this.axesSwitch.checked = s.showAxes;
  }

  /**
   * Coloca los deslizadores y pinta el fondo de S y L con su recorrido.
   * Las degradaciones usan hsl() de CSS solo como ayuda visual de la interfaz.
   * @param {{h: number, s: number, l: number}} hsl
   */
  renderHsl({ h, s, l }) {
    const H = Math.round(h), S = Math.round(s * 100), L = Math.round(l * 100);
    this.hsl.h.value = String(H);
    this.hsl.s.value = String(S);
    this.hsl.l.value = String(L);
    this.hslOut.h.textContent = `${H}°`;
    this.hslOut.s.textContent = `${S}%`;
    this.hslOut.l.textContent = `${L}%`;
    this.hsl.s.style.setProperty('--track', `linear-gradient(to right, hsl(${H} 0% ${L}%), hsl(${H} 100% ${L}%))`);
    this.hsl.l.style.setProperty('--track', `linear-gradient(to right, #000, hsl(${H} ${S}% 50%), #fff)`);
  }

  /** @param {string} text */
  renderColorReadout(text) {
    this.colorReadout.textContent = text;
  }

  /** @param {readonly Shape[]} shapes @param {number | null} selectedId */
  renderShapes(shapes, selectedId) {
    this.shapeCount.textContent = String(shapes.length);
    if (!shapes.length) {
      this.shapeList.innerHTML = '<li class="list-group-item small text-body-secondary">Sin figuras. Elige una herramienta y traza en el lienzo.</li>';
      return;
    }
    this.shapeList.innerHTML = shapes.map((s) => `
      <li class="list-group-item list-group-item-action d-flex align-items-center gap-2 py-1 small ${s.id === selectedId ? 'active' : ''}" data-id="${s.id}">
        <span class="swatch" style="background:${s.stroke}"></span>
        <span class="flex-grow-1 text-truncate">${s.name}</span>
        ${s.fill ? '<i class="bi bi-paint-bucket" title="Con relleno"></i>' : ''}
        <span class="badge ${s.id === selectedId ? 'text-bg-light' : 'text-bg-secondary'} fw-normal">${typeLabel(s)}</span>
        <button type="button" class="btn btn-sm p-0 px-1 border-0 ${s.id === selectedId ? 'text-white' : 'text-body-secondary'}" data-action="delete" title="Eliminar">
          <i class="bi bi-x-lg"></i>
        </button>
      </li>`).join('');
  }
}
