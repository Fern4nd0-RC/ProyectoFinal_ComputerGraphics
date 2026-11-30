// @ts-check
/**
 * MODELO de preferencias de la sesión: vista y colores activos.
 * No forma parte del historial de deshacer/rehacer.
 *
 * @typedef {{
 *   pixelSize: number,
 *   showGrid: boolean,
 *   showAxes: boolean,
 *   strokeColor: string,
 *   fillColor: string,
 * }} Settings
 */
export class SettingsModel extends EventTarget {
  /** @type {Settings} */
  #values = {
    pixelSize: 4,
    showGrid: true,
    showAxes: true,
    strokeColor: '#1f2937',
    fillColor: '#60a5fa',
  };

  /** @returns {Readonly<Settings>} */
  get values() { return this.#values; }

  /**
   * @template {keyof Settings} K
   * @param {K} key @param {Settings[K]} value
   */
  set(key, value) {
    if (this.#values[key] === value) return;
    this.#values = { ...this.#values, [key]: value };
    this.dispatchEvent(new CustomEvent('change', { detail: { key } }));
  }
}
