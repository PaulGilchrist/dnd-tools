// @maintained-by-ai 2026-12-12
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import {
    DIE_TYPES,
    computeTargetQuaternion,
    displayValueFor,
    rollDie,
} from './diceUtils';

describe('DIE_TYPES', () => {
    it('lists the six polyhedral dice in D&D order with matching face counts', () => {
        expect(DIE_TYPES).toEqual([
            { type: 'd4', sides: 4 },
            { type: 'd6', sides: 6 },
            { type: 'd8', sides: 8 },
            { type: 'd10', sides: 10 },
            { type: 'd12', sides: 12 },
            { type: 'd20', sides: 20 },
        ]);
    });
});

describe('displayValueFor', () => {
    it('reads a d10 zero as 10 and passes every other value through', () => {
        expect(displayValueFor('d10', 0)).toBe(10);
        expect(displayValueFor('d10', 7)).toBe(7);
        expect(displayValueFor('d20', 20)).toBe(20);
        expect(displayValueFor('d4', 3)).toBe(3);
    });
});

describe('rollDie', () => {
    const faces = [{ value: 5 }, { value: 11 }, { value: 17 }];

    it('maps uniform rolls onto face indices, clamping a roll of 1', () => {
        expect(rollDie(faces, () => 0).value).toBe(5);
        expect(rollDie(faces, () => 0.5).value).toBe(11);
        expect(rollDie(faces, () => 1).value).toBe(17);
    });

    it('defaults to Math.random and only ever returns a real face', () => {
        expect(faces).toContainEqual(rollDie(faces));
    });
});

describe('computeTargetQuaternion', () => {
    const apply = (q, v) => new Vector3(v[0], v[1], v[2]).applyQuaternion(q);

    it('is the identity when the face already looks at the camera upright', () => {
        const q = computeTargetQuaternion([0, 0, 1], [0, 1, 0]);
        expect(q.x).toBeCloseTo(0, 6);
        expect(q.y).toBeCloseTo(0, 6);
        expect(q.z).toBeCloseTo(0, 6);
        expect(q.w).toBeCloseTo(1, 6);
    });

    it('turns a +X face to the camera with its number upright', () => {
        const q = computeTargetQuaternion([1, 0, 0], [0, 0, 1]);
        const n = apply(q, [1, 0, 0]);
        const u = apply(q, [0, 0, 1]);
        expect(n.x).toBeCloseTo(0, 6);
        expect(n.y).toBeCloseTo(0, 6);
        expect(n.z).toBeCloseTo(1, 6);
        expect(u.x).toBeCloseTo(0, 6);
        expect(u.y).toBeCloseTo(1, 6);
        expect(u.z).toBeCloseTo(0, 6);
    });

    it('orthogonalises an up vector that is not perpendicular to the face', () => {
        // up = [1,0,1] has a component along the normal; only its perpendicular
        // part [0,0,1] may land screen-up, or the number would come out tilted.
        const q = computeTargetQuaternion([1, 0, 0], [1, 0, 1]);
        const n = apply(q, [1, 0, 0]);
        const u = apply(q, [0, 0, 1]);
        expect(n.z).toBeCloseTo(1, 6);
        expect(u.y).toBeCloseTo(1, 6);
        expect(u.z).toBeCloseTo(0, 6);
    });

    it('handles a tilted face from the real d20 mapping', () => {
        // A d20 face normal with its tangent up, as stored in dice-faces.json
        // (rounded to 6 decimals there, so normalise before comparing).
        const normal = new Vector3(0, 0.5257, 0.8507).normalize().toArray();
        const up = new Vector3(0, 0.8507, -0.5257).normalize().toArray();
        const q = computeTargetQuaternion(normal, up);
        const n = apply(q, normal);
        const u = apply(q, up);
        expect(n.z).toBeCloseTo(1, 5);
        expect(u.y).toBeCloseTo(1, 5);
        expect(u.z).toBeCloseTo(0, 5);
    });
});