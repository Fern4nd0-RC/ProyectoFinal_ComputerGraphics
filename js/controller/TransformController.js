// @ts-check
import { translation, rotationAround, scalingAround, reflection } from '../core/math/matrix3.js';
import { centroid } from '../model/shapes.js';

/**
 * CONTROLADOR de transformaciones: construye la matriz homogénea a partir de
 * los parámetros de la vista, la aplica a la figura seleccionada a través del
 * modelo y decide qué mostrar en el inspector de matrices.
 *
 * @typedef {import('../view/PropertiesView.js').TransformOp} TransformOp
 * @typedef {import('../view/PropertiesView.js').TransformParams} TransformParams
 * @typedef {{ shapeId: number, applied: number[], label: string }} Inspection
 */
export class TransformController {
  /** @type {Inspection | null} última operación, para el inspector */
  #last = null;

  /**
   * @param {{
   *   scene: import('../model/SceneModel.js').SceneModel,
   *   properties: import('../view/PropertiesView.js').PropertiesView,
   *   status: import('../view/StatusView.js').StatusView,
   * }} deps
   */
  constructor(deps) {
    this.deps = deps;
    deps.properties.onTransform((op, params) => this.apply(op, params));
    deps.properties.onUseCentroid(() => this.useCentroid());
  }

  /**
   * Construye la matriz homogénea 3x3 de una operación.
   * @param {TransformOp} op @param {TransformParams} p
   * @returns {{ m: number[], label: string }}
   */
  static buildMatrix(op, p) {
    switch (op) {
      case 'translate': return { m: translation(p.dx, p.dy), label: `T(${p.dx}, ${p.dy})` };
      case 'rotate': return {
        m: rotationAround((p.theta * Math.PI) / 180, p.px, p.py),
        label: `T(p)·R(${p.theta}°)·T(−p)`,
      };
      case 'scale': return {
        m: scalingAround(p.sx, p.sy, p.px, p.py),
        label: `T(p)·S(${p.sx}, ${p.sy})·T(−p)`,
      };
      case 'reflect': return { m: reflection(p.axis), label: `Reflexión ${p.axis}` };
      default: throw new Error(`Operación desconocida: ${op}`);
    }
  }

  /** @param {TransformOp} op @param {TransformParams} params */
  apply(op, params) {
    const { scene, status } = this.deps;
    const shape = scene.selected;
    if (!shape) { status.toast('Selecciona una figura primero.', 'warning'); return; }
    if (op === 'scale' && (params.sx === 0 || params.sy === 0)) {
      // det = 0: la figura colapsa a una recta o un punto y la matriz deja de ser invertible
      status.toast('Un factor de escala 0 colapsa la figura (det = 0). Usa un valor distinto de 0.', 'warning');
      return;
    }

    const { m, label } = TransformController.buildMatrix(op, params);
    this.#last = { shapeId: shape.id, applied: m, label };
    scene.transformShape(shape.id, m); // el modelo notifica y la app se redibuja
  }

  useCentroid() {
    const shape = this.deps.scene.selected;
    if (!shape) return;
    const c = centroid(shape);
    this.deps.properties.setPivot(c.x, c.y);
  }

  /** Pinta el inspector según la figura seleccionada y la última operación. */
  renderInspector() {
    const shape = this.deps.scene.selected;
    if (!shape) { this.deps.properties.renderMatrices({}); return; }
    const last = this.#last && this.#last.shapeId === shape.id ? this.#last : {};
    this.deps.properties.renderMatrices({ ...last, accumulated: shape.matrix });
  }
}
