// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { filterToParams, paramsToFilter, resetUrlParams } from './equipmentFilterUrl';
import {
    EQUIPMENT_CATEGORY_OPTIONS,
    EQUIPMENT_RANGE_OPTIONS,
    EQUIPMENT_PROPERTY_OPTIONS
} from './equipmentFilterOptions';

// This module is lane CONFIG wiring (keys + vocabularies) over the shared
// createLaneFilterUrl factory. The factory contract itself (serialize, strip
// with ?index= preservation and non-mutation, hasFilterParams presence, the
// reset no-churn guard, the legacy 'Bookmarked' normalization chain) is
// pinned end-to-end for this lane by EquipmentItems.shareUrl.test.jsx and by
// the sibling lane files / filterUrl.test.js — this file covers what is
// UNIQUE to the equipment wiring, plus the resetUrlParams unit locks the
// sibling lanes carry (the lane's Reset/Reveal tests pin the same contract
// end-to-end; these pin the URL-write side at the handler boundary).

// Mirrors DEFAULT_EQUIPMENT_FILTER (src/components/equipment-items/
// EquipmentItems.jsx) — loadEquipmentFilter is the only caller.
const DEFAULTS = { category: 'All', bookmarked: 'All', name: '', property: 'All', range: 'All' };

const search = (qs) => new URLSearchParams(qs);

describe('equipmentFilterUrl — lane wiring', () => {
    it('returns null when no filter params are present (lane falls back to the saved filter)', () => {
        expect(paramsToFilter(search(''), DEFAULTS)).toBeNull();
        expect(paramsToFilter(search('index=longsword'), DEFAULTS)).toBeNull();
    });

    // ad7bc95 parity: every select-backed axis clamps at the URL boundary to
    // the shared vocabulary, falling back to the lane default — one bogus
    // value per axis cannot produce a filter state the form's <select>s
    // cannot represent.
    it('clamps a bogus value on every enum axis to the lane defaults', () => {
        const filter = paramsToFilter(search('category=Bogus&range=Bogus&property=Bogus&bookmarked=Bogus'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS });
    });

    // The boundary accepts EXACTLY the form's vocabulary: every option value
    // in the shared arrays passes through unchanged — form and URL boundary
    // cannot drift. (Range/property carrying through under a non-Weapon
    // category is inert by predicate design — same pass-through path.)
    it('passes every shared-vocabulary value through unchanged', () => {
        EQUIPMENT_CATEGORY_OPTIONS.forEach((value) => {
            expect(paramsToFilter(search(`category=${encodeURIComponent(value)}`), DEFAULTS).category).toBe(value);
        });
        EQUIPMENT_RANGE_OPTIONS.forEach((value) => {
            expect(paramsToFilter(search(`range=${encodeURIComponent(value)}`), DEFAULTS).range).toBe(value);
        });
        EQUIPMENT_PROPERTY_OPTIONS.forEach((value) => {
            expect(paramsToFilter(search(`property=${encodeURIComponent(value)}`), DEFAULTS).property).toBe(value);
        });
    });

    // One round-trip pins the whole boundary contract: well-ranged params
    // pass through and defaults fill in, the over-length ?name= clamps to
    // MAX_NAME_LENGTH, filterToParams serializes every key, and a re-parse of
    // the serialized form is identical (garbage never returns via the share
    // row).
    it('round-trips a filter with an over-length name identically', () => {
        const clamped = paramsToFilter(
            search(`name=${'z'.repeat(60)}&category=Armor&range=Ranged&property=Light`),
            DEFAULTS
        );
        expect(clamped.name).toHaveLength(49);
        expect(clamped.category).toBe('Armor');
        expect(clamped.bookmarked).toBe('All');
        const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
        expect(reparsed).toEqual(clamped);
    });

    const fullFilterQuery = 'name=zzqx&category=All&range=All&property=All&bookmarked=true';

    it('resetUrlParams strips the filter params and preserves ?index=', () => {
        const setSearchParams = vi.fn();
        resetUrlParams(setSearchParams, search(`${fullFilterQuery}&index=longsword`));
        expect(setSearchParams).toHaveBeenCalledTimes(1);
        expect([...setSearchParams.mock.calls[0][0].entries()]).toEqual([['index', 'longsword']]);
    });

    // The no-churn guard: a typed-filter Reset (clean address bar) must not
    // push a duplicate identical history entry.
    it('resetUrlParams skips the URL write when no filter params are present', () => {
        const setSearchParams = vi.fn();
        resetUrlParams(setSearchParams, search(''));
        resetUrlParams(setSearchParams, search('index=longsword'));
        expect(setSearchParams).not.toHaveBeenCalled();
    });
});