// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import {
    filterToParams,
    paramsToFilter,
    hasFilterParams,
    stripFilterParams,
    resetUrlParams
} from './monsterFilterUrl';
import { MONSTER_SIZE_OPTIONS, MONSTER_TYPE_OPTIONS } from './monsterFilterOptions';
import { BOOKMARKED_PARAM_VALUES } from './bookmarkedFilter';

// This module is lane CONFIG wiring (keys + numericKeys + vocabularies) over
// the shared createLaneFilterUrl factory. The factory's generic contract is
// pinned elsewhere: sanitizeFilter's NaN repair + warn in localStorage.test.js,
// clampFilterName in filterName.test.js, the legacy 'Bookmarked' -> 'true'
// normalization chain end-to-end in MonsterSearch.shareUrl.test.jsx, and the
// sibling lane files (equipmentFilterUrl.test.js / magicItemFilterUrl.test.js).
// This file covers what is UNIQUE to the monster wiring: the numericKeys axes
// (the only lane with them — the '' cleared-input sentinel, garbage repair to
// lane defaults, no range clamps the form allows) and the monster
// vocabularies.

// Mirrors MONSTER_DEFAULT_FILTER (src/hooks/useMonsterFilter.js) — the hook
// is the only caller of paramsToFilter for this lane.
const DEFAULTS = {
    bookmarked: 'All',
    challengeRatingMin: 0,
    challengeRatingMax: 30,
    name: '',
    size: 'All',
    type: 'All',
    xpMin: 0,
    xpMax: 155000,
};

const search = (qs) => new URLSearchParams(qs);

describe('monsterFilterUrl — paramsToFilter (load-path clamps)', () => {
    it('returns null when no filter params are present', () => {
        expect(paramsToFilter(search(''), DEFAULTS)).toBeNull();
        expect(paramsToFilter(search('index=goblin'), DEFAULTS)).toBeNull();
    });

    it('passes well-ranged params through (fractional CR intact) and fills the rest from defaults', () => {
        // step="0.25" CR inputs: fractional values must survive intact.
        const filter = paramsToFilter(search('name=gob&type=Beast&challengeRatingMin=0.25'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS, name: 'gob', type: 'Beast', challengeRatingMin: 0.25 });
    });

    // The lane's number handlers store '' for a cleared field and map it to
    // the documented default (0 for mins, 30 for the CR max, 155000 for the
    // XP max). An empty URL param must produce EXACTLY that state — Number('')
    // === 0 would silently turn a shared cleared-XP-max link into a 0-card
    // filter.
    it("keeps the empty-param cleared-input sentinel ('', not 0)", () => {
        expect(paramsToFilter(search('xpMax='), DEFAULTS).xpMax).toBe('');
        expect(paramsToFilter(search('challengeRatingMax='), DEFAULTS).challengeRatingMax).toBe('');
    });

    // Garbage reaches sanitizeFilter's Number.isFinite repair (NaN via
    // Number('abc')); the repair + warn contract itself is pinned in
    // localStorage.test.js — here only the lane wiring lands on lane defaults.
    it('repairs garbage numeric params to the lane defaults', () => {
        const filter = paramsToFilter(search('challengeRatingMin=abc&xpMax=xyz'), DEFAULTS);
        expect(filter.challengeRatingMin).toBe(0);
        expect(filter.xpMax).toBe(155000);
    });

    // No spells-style max clamp here: typing 0 into the CR/XP max fields
    // stores 0 (the handlers coerce '' only), so ?challengeRatingMax=0 must
    // stay 0 — URL and UI agree. Inverted NON-zero ranges pass through for
    // the same reason (the form allows them; EmptyFilterState's inverted-range
    // hint explains them).
    it('does not clamp numeric ranges the form allows — explicit 0 max, inverted non-zero range', () => {
        expect(paramsToFilter(search('challengeRatingMax=0'), DEFAULTS).challengeRatingMax).toBe(0);
        const inverted = paramsToFilter(search('xpMin=9000&xpMax=100'), DEFAULTS);
        expect(inverted.xpMin).toBe(9000);
        expect(inverted.xpMax).toBe(100);
    });

    // ad7bc95 parity (bug-spells-enum-filter-params-unvalidated): every
    // select-backed axis clamps at the URL boundary to the shared vocabulary,
    // falling back to the lane default — the effective filter, the displayed
    // selects, and the persisted key always agree. This also proves defaults
    // fill every untouched axis.
    it('clamps ALL bogus enum axes together into one consistent default filter', () => {
        expect(paramsToFilter(search('size=Bogus&type=Bogus&bookmarked=Bogus'), DEFAULTS)).toEqual({ ...DEFAULTS });
    });

    // The boundary accepts EXACTLY the form's vocabulary: every option value
    // in the shared arrays passes through unchanged — form and URL boundary
    // cannot drift. The legacy 'Bookmarked' literal passes through too; the
    // lane's load path (useMonsterFilter) owns normalizing it to 'true'
    // (pinned end-to-end in MonsterSearch.shareUrl.test.jsx).
    it("passes every shared-vocabulary value through unchanged, including the legacy 'Bookmarked' literal", () => {
        MONSTER_SIZE_OPTIONS.forEach(({ value }) => {
            expect(paramsToFilter(search(`size=${encodeURIComponent(value)}`), DEFAULTS).size).toBe(value);
        });
        MONSTER_TYPE_OPTIONS.forEach(({ value }) => {
            expect(paramsToFilter(search(`type=${encodeURIComponent(value)}`), DEFAULTS).type).toBe(value);
        });
        BOOKMARKED_PARAM_VALUES.forEach((value) => {
            expect(paramsToFilter(search(`bookmarked=${encodeURIComponent(value)}`), DEFAULTS).bookmarked).toBe(value);
        });
    });
});

describe('monsterFilterUrl — filterToParams round-trip', () => {
    it('round-trips a full non-default filter identically (every key serializes and re-parses)', () => {
        const filter = { ...DEFAULTS, name: 'goblin', size: 'Small', type: 'Beast', challengeRatingMin: 0.25, challengeRatingMax: 5, xpMin: 10, xpMax: 2000, bookmarked: 'false' };
        expect(paramsToFilter(search(filterToParams(filter)), DEFAULTS)).toEqual(filter);
    });

    it("round-trips a clamped/cleared filter identically — garbage never returns via the share row", () => {
        const clamped = paramsToFilter(search(`size=Bogus&type=Bogus&name=${'z'.repeat(60)}&xpMax=`), DEFAULTS);
        expect(clamped.name).toHaveLength(49);
        expect(clamped.size).toBe('All');
        const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
        expect(reparsed).toEqual(clamped);
        expect(reparsed.xpMax).toBe('');
    });
});

describe('monsterFilterUrl — strip/has/reset (Reset/Reveal URL cleanup)', () => {
    const fullFilterQuery = 'name=zzqx&size=All&type=All&challengeRatingMin=0&challengeRatingMax=30&xpMin=0&xpMax=155000&bookmarked=true';

    it('stripFilterParams removes every lane param but preserves ?index= — selective removal from a copy', () => {
        const input = search(`${fullFilterQuery}&index=goblin`);
        const stripped = stripFilterParams(input);
        expect([...stripped.entries()]).toEqual([['index', 'goblin']]);
        // The input params are untouched.
        expect(input.get('name')).toBe('zzqx');
        expect(input.get('index')).toBe('goblin');
    });

    it('hasFilterParams keys on presence, not truthiness — an empty-value lane param still counts', () => {
        expect(hasFilterParams(search(''))).toBe(false);
        expect(hasFilterParams(search('index=goblin'))).toBe(false);
        expect(hasFilterParams(search('name='))).toBe(true);
        expect(hasFilterParams(search('bookmarked=true'))).toBe(true);
    });

    // The no-churn guard: a typed-filter Reset (clean address bar) must not
    // push a duplicate identical history entry.
    it('resetUrlParams writes the stripped URL when filter params are present and skips the write otherwise', () => {
        const setSearchParams = vi.fn();
        resetUrlParams(setSearchParams, search(`${fullFilterQuery}&index=goblin`));
        expect(setSearchParams).toHaveBeenCalledTimes(1);
        expect([...setSearchParams.mock.calls[0][0].entries()]).toEqual([['index', 'goblin']]);
        setSearchParams.mockClear();
        resetUrlParams(setSearchParams, search(''));
        resetUrlParams(setSearchParams, search('index=goblin'));
        expect(setSearchParams).not.toHaveBeenCalled();
    });
});
