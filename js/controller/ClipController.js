// @ts-check
import { computeOutcode, clipLine, outcodeToString, INSIDE } from '../core/clip/cohenSutherland.js';
import { worldEdges, isExactCircle } from '../model/shapes.js';

/**
 * CONTROLADOR del recorte: recibe la ventana desde la vista, la guarda en el
 * modelo y arma el reporte didáctico de Cohen-Sutherland (outcodes de cada
 * arista de la figura seleccionada y si se acepta, se rechaza o se recorta).
 *
 * @typedef {{
 *   edge: number,
 *   c0: string, c1: string,
 *   and: string, or: string,
 *   status: 'aceptado' | 'rechazado' | 'recortado'
 * }} ClipRow
 */
export class ClipController {
  /**
   * @param {{
   *   scene: import('../model/SceneModel.js').SceneModel,
   *   properties: import('../view/PropertiesView.js').PropertiesView,
   * }} deps
   */
  constructor(deps) {
    this.deps = deps;
    deps.properties.onClipChange((clip) => deps.scene.setClip(clip));
  }

  /** Construye el reporte para la figura seleccionada. */
  report() {
    const { scene } = this.deps;
    const clip = scene.clip;
    const shape = scene.selected;
    if (!clip.enabled) return { message: 'Activa la ventana para ver los códigos de región.' };
    if (!shape) return { message: 'Selecciona una línea o polígono para analizar sus aristas.' };
    if (isExactCircle(shape)) {
      return { message: 'Los círculos se recortan píxel a píxel: Cohen-Sutherland solo aplica a segmentos.' };
    }

    /** @type {ClipRow[]} */
    const rows = worldEdges(shape).map(([a, b], i) => {
      const c0 = computeOutcode(a.x, a.y, clip);
      const c1 = computeOutcode(b.x, b.y, clip);
      const res = clipLine(a, b, clip);
      return {
        edge: i + 1,
        c0: outcodeToString(c0),
        c1: outcodeToString(c1),
        and: outcodeToString(c0 & c1),
        or: outcodeToString(c0 | c1),
        status: res ? res.status : 'rechazado',
      };
    });

    const trivialAccept = rows.filter((r) => r.or === outcodeToString(INSIDE)).length;
    const trivialReject = rows.filter((r) => r.and !== outcodeToString(INSIDE)).length;
    return { shapeName: shape.name, rows, trivialAccept, trivialReject };
  }

  render() {
    this.deps.properties.renderClip(this.deps.scene.clip);
    this.deps.properties.renderClipReport(this.report());
  }
}
