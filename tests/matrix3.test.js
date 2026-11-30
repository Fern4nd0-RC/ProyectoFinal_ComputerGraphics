import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  identity, multiply, compose, applyToPoint, invert, translation, scaling,
  rotation, rotationAround, scalingAround, reflection,
} from '../js/core/math/matrix3.js';

/** Compara puntos con tolerancia numérica. */
function near(p, q, eps = 1e-9) {
  assert.ok(Math.abs(p.x - q.x) < eps && Math.abs(p.y - q.y) < eps, `${JSON.stringify(p)} ≈ ${JSON.stringify(q)}`);
}

test('identidad es neutra en el producto', () => {
  const m = translation(3, -2);
  assert.deepEqual(multiply(identity(), m), m);
  assert.deepEqual(multiply(m, identity()), m);
});

test('traslación y escalado básicos', () => {
  near(applyToPoint(translation(5, -3), { x: 1, y: 1 }), { x: 6, y: -2 });
  near(applyToPoint(scaling(2, 3), { x: 1, y: 1 }), { x: 2, y: 3 });
});

test('compose(A, B) aplica B primero', () => {
  const m = compose(translation(10, 0), scaling(2, 2));
  near(applyToPoint(m, { x: 1, y: 1 }), { x: 12, y: 2 });
});

test('inversa: M · M⁻¹ = I', () => {
  const m = compose(translation(4, 7), scaling(2, -3));
  const r = multiply(m, invert(m));
  identity().forEach((v, i) => assert.ok(Math.abs(r[i] - v) < 1e-12));
});

// --- Rotación, escalado con pivote y reflexión ----------------------------------

test('rotación de 90° lleva (1,0) a (0,1)', () => {
  near(applyToPoint(rotation(Math.PI / 2), { x: 1, y: 0 }), { x: 0, y: 1 });
});

test('rotación con pivote deja fijo al pivote', () => {
  near(applyToPoint(rotationAround(1.234, 5, -2), { x: 5, y: -2 }), { x: 5, y: -2 });
  near(applyToPoint(rotationAround(Math.PI, 5, 0), { x: 6, y: 0 }), { x: 4, y: 0 });
});

test('escalado con pivote deja fijo al pivote', () => {
  near(applyToPoint(scalingAround(3, 2, 4, 4), { x: 4, y: 4 }), { x: 4, y: 4 });
  near(applyToPoint(scalingAround(2, 2, 1, 1), { x: 2, y: 2 }), { x: 3, y: 3 });
});

test('reflexiones', () => {
  const p = { x: 3, y: 5 };
  near(applyToPoint(reflection('x'), p), { x: 3, y: -5 });
  near(applyToPoint(reflection('y'), p), { x: -3, y: 5 });
  near(applyToPoint(reflection('origin'), p), { x: -3, y: -5 });
  near(applyToPoint(reflection('y=x'), p), { x: 5, y: 3 });
});

test('isSimilarity distingue escalado uniforme de no uniforme', async () => {
  const { isSimilarity } = await import('../js/core/math/matrix3.js');
  assert.equal(isSimilarity(scaling(2, 2)), true);
  assert.equal(isSimilarity(compose(translation(5, 1), scaling(-3, 3))), true);
  assert.equal(isSimilarity(scaling(2, 1)), false);
});

test('el orden de composición importa: R·T ≠ T·R', () => {
  const p = { x: 1, y: 0 };
  near(applyToPoint(compose(rotation(Math.PI / 2), translation(1, 0)), p), { x: 0, y: 2 });
  near(applyToPoint(compose(translation(1, 0), rotation(Math.PI / 2)), p), { x: 1, y: 1 });
});

test('dos reflexiones sobre el mismo eje regresan a la identidad', () => {
  for (const axis of ['x', 'y', 'origin', 'y=x']) {
    assert.deepEqual(multiply(reflection(axis), reflection(axis)), identity());
  }
});
