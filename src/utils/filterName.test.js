// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { MAX_NAME_LENGTH, clampFilterName } from './filterName';

// Locks the shared name-filter boundary used by the four filter forms
// (spells, monsters, equipment, magic items) and the two untrusted load
// paths that clamp with it: paramsToFilter (URL ?name=) and the spells
// lane's loadSpellFilter (persisted filters). Direct unit checks of the
// utility; the URL-boundary integration lives in filterUrl.test.js and
// equipmentFilterUrl.test.js — no duplication here.

describe('MAX_NAME_LENGTH', () => {
    it('is 49 — one below the validation bound (the alert fires at >= 50)', () => {
        expect(MAX_NAME_LENGTH).toBe(49);
    });
});

describe('clampFilterName', () => {
    it('truncates an over-length name to the shared bound', () => {
        const long = 'x'.repeat(60);
        const clamped = clampFilterName(long);
        expect(clamped).toHaveLength(MAX_NAME_LENGTH);
        expect(clamped).toBe(long.slice(0, MAX_NAME_LENGTH));
    });

    it('passes names at or below the bound through untouched', () => {
        const atBound = 'y'.repeat(MAX_NAME_LENGTH);
        expect(clampFilterName(atBound)).toBe(atBound);
        expect(clampFilterName('fire')).toBe('fire');
        expect(clampFilterName('')).toBe('');
    });

    it('passes non-strings through — sanitizeFilter owns type repair', () => {
        expect(clampFilterName(123)).toBe(123);
        expect(clampFilterName(null)).toBe(null);
        expect(clampFilterName(undefined)).toBe(undefined);
    });
});