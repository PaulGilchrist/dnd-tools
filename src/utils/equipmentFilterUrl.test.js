import { describe, it, expect, vi } from 'vitest';
import {
    EQUIPMENT_FILTER_PARAM_KEYS,
    filterToParams,
    paramsToFilter,
    hasFilterParams,
    stripFilterParams,
    resetUrlParams
} from './equipmentFilterUrl';
import {
    EQUIPMENT_CATEGORY_OPTIONS,
    EQUIPMENT_RANGE_OPTIONS,
    EQUIPMENT_PROPERTY_OPTIONS
} from './equipmentFilterOptions';

// Mirrors DEFAULT_EQUIPMENT_FILTER (src/components/equipment-items/
// EquipmentItems.jsx) — the lane's loadEquipmentFilter is the only caller of
// paramsToFilter.
const DEFAULTS = { category: 'All', bookmarked: 'All', name: '', property: 'All', range: 'All' };

const search = (qs) => new URLSearchParams(qs);

describe('equipmentFilterUrl — paramsToFilter', () => {
    it('returns null when no filter params are present', () => {
        expect(paramsToFilter(search(''), DEFAULTS)).toBeNull();
        expect(paramsToFilter(search('index=longsword'), DEFAULTS)).toBeNull();
    });

    it('passes well-ranged params through and fills the rest from defaults', () => {
        const filter = paramsToFilter(search('name=longsword&category=Weapon&range=Melee&property=Versatile'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS, name: 'longsword', category: 'Weapon', range: 'Melee', property: 'Versatile' });
    });

    it('clamps an over-length ?name= param to MAX_NAME_LENGTH', () => {
        const long = 'x'.repeat(60);
        expect(paramsToFilter(search(`name=${long}`), DEFAULTS).name).toBe(long.slice(0, 49));
    });

    // Range/Property only apply to the Weapon category in the predicate — a
    // URL carrying them under another (or no) category stays INERT, exactly
    // like the form state before the category switch. No failure mode: the
    // values pass the vocabulary clamp and the predicate ignores them.
    it('carries range/property params through for inert non-weapon use', () => {
        const filter = paramsToFilter(search('property=Heavy'), DEFAULTS);
        expect(filter.property).toBe('Heavy');
        expect(filter.category).toBe('All');
    });
});

// ad7bc95 parity (bug-spells-enum-filter-params-unvalidated): the select-
// backed axes clamp at the URL boundary to the shared vocabulary (the same
// source EquipmentFilterForm renders from), falling back to the lane
// default.
describe('equipmentFilterUrl — enum-vocabulary clamp', () => {
    it('clamps a bogus category to the lane default (All)', () => {
        expect(paramsToFilter(search('category=Bogus'), DEFAULTS).category).toBe('All');
    });

    it('clamps a bogus range to the lane default (All)', () => {
        expect(paramsToFilter(search('range=Bogus'), DEFAULTS).range).toBe('All');
    });

    it('clamps a bogus property to the lane default (All)', () => {
        expect(paramsToFilter(search('property=Bogus'), DEFAULTS).property).toBe('All');
    });

    it('clamps a bogus bookmarked to the lane default (All)', () => {
        expect(paramsToFilter(search('bookmarked=Bogus'), DEFAULTS).bookmarked).toBe('All');
    });

    it('clamps ALL bogus enum axes together into one consistent default filter', () => {
        const filter = paramsToFilter(search('category=Bogus&range=Bogus&property=Bogus&bookmarked=Bogus'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS });
    });

    // The boundary accepts EXACTLY the form's vocabulary: every option value
    // in the shared arrays passes through unchanged — form and URL boundary
    // cannot drift.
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

    // The legacy 'Bookmarked' literal passes through — the lane's load path
    // (EquipmentItems.jsx loadEquipmentFilter) owns normalizing it to 'true'.
    it("passes the legacy 'Bookmarked' bookmarked value through (lane normalizes to 'true')", () => {
        expect(paramsToFilter(search('bookmarked=Bookmarked'), DEFAULTS).bookmarked).toBe('Bookmarked');
    });
});

describe('equipmentFilterUrl — filterToParams round-trip', () => {
    it('serializes every FILTER_PARAM_KEYS entry with the lane values', () => {
        const filter = { ...DEFAULTS, name: 'longsword', category: 'Weapon', range: 'Melee', property: 'Versatile', bookmarked: 'true' };
        const parsed = new URLSearchParams(filterToParams(filter));
        EQUIPMENT_FILTER_PARAM_KEYS.forEach((key) => {
            expect(parsed.get(key)).toBe(String(filter[key]));
        });
        // Enum axes serialize as their values ('All', never empty strings) —
        // the share-URL shape the acceptance criteria lock.
        expect(parsed.get('category')).toBe('Weapon');
        expect(parsed.get('bookmarked')).toBe('true');
    });

    it('round-trips a full filter identically', () => {
        const filter = { ...DEFAULTS, name: 'shield', category: 'Armor', range: 'Ranged', property: 'Light', bookmarked: 'false' };
        expect(paramsToFilter(search(filterToParams(filter)), DEFAULTS)).toEqual(filter);
    });

    it('round-trips a clamped filter identically (garbage never returns via the share row)', () => {
        const clamped = paramsToFilter(search('category=Bogus&property=Bogus&name=' + 'z'.repeat(60)), DEFAULTS);
        const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
        expect(reparsed).toEqual(clamped);
        expect(reparsed.name).toHaveLength(49);
    });
});

describe('equipmentFilterUrl — strip/has/reset (Reset/Reveal URL cleanup)', () => {
    const fullFilterQuery = 'name=zzqx&category=All&range=All&property=All&bookmarked=true';

    it('removes every filter param — the empty result re-parses to no filter', () => {
        const stripped = stripFilterParams(search(fullFilterQuery));
        expect(stripped.toString()).toBe('');
        expect(paramsToFilter(stripped, DEFAULTS)).toBeNull();
        expect(hasFilterParams(stripped)).toBe(false);
    });

    it('preserves non-filter params (?index=) — selective removal, never a blanket clear', () => {
        const stripped = stripFilterParams(search(`${fullFilterQuery}&index=longsword`));
        expect([...stripped.entries()]).toEqual([['index', 'longsword']]);
    });

    it('does not mutate the input params', () => {
        const input = search(`${fullFilterQuery}&index=longsword`);
        stripFilterParams(input);
        expect(input.get('name')).toBe('zzqx');
        expect(input.get('index')).toBe('longsword');
    });

    it('hasFilterParams is false for empty and index-only params', () => {
        expect(hasFilterParams(search(''))).toBe(false);
        expect(hasFilterParams(search('index=longsword'))).toBe(false);
    });

    it('hasFilterParams is true for any single filter key', () => {
        expect(hasFilterParams(search('name='))).toBe(true);
        expect(hasFilterParams(search('bookmarked=true'))).toBe(true);
    });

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