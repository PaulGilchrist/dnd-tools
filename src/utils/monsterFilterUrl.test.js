import { describe, it, expect, vi } from 'vitest';
import {
    MONSTER_FILTER_PARAM_KEYS,
    filterToParams,
    paramsToFilter,
    hasFilterParams,
    stripFilterParams,
    resetUrlParams
} from './monsterFilterUrl';
import { MONSTER_SIZE_OPTIONS, MONSTER_TYPE_OPTIONS } from './monsterFilterOptions';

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

describe('monsterFilterUrl — paramsToFilter', () => {
    it('returns null when no filter params are present', () => {
        expect(paramsToFilter(search(''), DEFAULTS)).toBeNull();
        expect(paramsToFilter(search('index=goblin'), DEFAULTS)).toBeNull();
    });

    it('passes well-ranged params through and fills the rest from defaults', () => {
        const filter = paramsToFilter(search('name=gob&type=Beast'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS, name: 'gob', type: 'Beast' });
    });

    // The lane's number handlers store '' for a cleared field and map it to
    // the documented default (0 for mins, 30 for the CR max, 155000 for the
    // XP max). An empty URL param must produce EXACTLY that state — Number('')
    // === 0 would silently turn a shared cleared-XP-max link into a 0-card
    // filter.
    it('keeps the empty-param cleared-input sentinel (\'\', not 0)', () => {
        const filter = paramsToFilter(search('xpMax='), DEFAULTS);
        expect(filter.xpMax).toBe('');
        const cr = paramsToFilter(search('challengeRatingMax='), DEFAULTS);
        expect(cr.challengeRatingMax).toBe('');
    });

    // step="0.25" CR inputs: fractional values must survive intact.
    it('passes fractional CR params through', () => {
        const filter = paramsToFilter(search('challengeRatingMin=0.25&challengeRatingMax=1'), DEFAULTS);
        expect(filter.challengeRatingMin).toBe(0.25);
        expect(filter.challengeRatingMax).toBe(1);
    });

    it('repairs garbage numeric params to the lane defaults via sanitizeFilter', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const filter = paramsToFilter(search('challengeRatingMin=abc&xpMax=xyz'), DEFAULTS);
        expect(filter.challengeRatingMin).toBe(0);
        expect(filter.xpMax).toBe(155000);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('challengeRatingMin'));
        warn.mockRestore();
    });

    // No spells-style max clamp here: typing 0 into the CR/XP max fields
    // stores 0 (the handlers coerce '' only), so ?challengeRatingMax=0 must
    // stay 0 — URL and UI agree. Inverted NON-zero ranges pass through for
    // the same reason (the form allows them; EmptyFilterState's inverted-range
    // hint explains them).
    it('does not clamp an explicit 0 max — the UI can type it', () => {
        expect(paramsToFilter(search('challengeRatingMax=0'), DEFAULTS).challengeRatingMax).toBe(0);
    });

    it('passes inverted non-zero ranges through — the UI allows them', () => {
        const filter = paramsToFilter(search('xpMin=9000&xpMax=100'), DEFAULTS);
        expect(filter.xpMin).toBe(9000);
        expect(filter.xpMax).toBe(100);
    });

    it('clamps an over-length ?name= param to MAX_NAME_LENGTH', () => {
        const long = 'x'.repeat(60);
        expect(paramsToFilter(search(`name=${long}`), DEFAULTS).name).toBe(long.slice(0, 49));
    });
});

// ad7bc95 parity (bug-spells-enum-filter-params-unvalidated): the select-
// backed axes clamp at the URL boundary to the shared vocabulary (the same
// source Monster2024FilterControls renders from), falling back to the lane
// default — the effective filter, the displayed selects, and the persisted
// key always agree.
describe('monsterFilterUrl — enum-vocabulary clamp', () => {
    it('clamps a bogus size to the lane default (All)', () => {
        expect(paramsToFilter(search('size=Bogus'), DEFAULTS).size).toBe('All');
    });

    it('clamps a bogus type to the lane default (All)', () => {
        expect(paramsToFilter(search('type=Bogus'), DEFAULTS).type).toBe('All');
    });

    it('clamps a bogus bookmarked to the lane default (All)', () => {
        expect(paramsToFilter(search('bookmarked=Bogus'), DEFAULTS).bookmarked).toBe('All');
    });

    it('clamps ALL bogus enum axes together into one consistent default filter', () => {
        const filter = paramsToFilter(search('size=Bogus&type=Bogus&bookmarked=Bogus'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS });
    });

    // The boundary accepts EXACTLY the form's vocabulary: every option value
    // in the shared arrays passes through unchanged — form and URL boundary
    // cannot drift.
    it('passes every shared-vocabulary value through unchanged', () => {
        MONSTER_SIZE_OPTIONS.forEach(({ value }) => {
            expect(paramsToFilter(search(`size=${encodeURIComponent(value)}`), DEFAULTS).size).toBe(value);
        });
        MONSTER_TYPE_OPTIONS.forEach(({ value }) => {
            expect(paramsToFilter(search(`type=${encodeURIComponent(value)}`), DEFAULTS).type).toBe(value);
        });
    });

    // The legacy 'Bookmarked' literal passes through — the lane's load path
    // (useMonsterFilter) owns normalizing it to 'true'.
    it("passes the legacy 'Bookmarked' bookmarked value through (lane normalizes to 'true')", () => {
        expect(paramsToFilter(search('bookmarked=Bookmarked'), DEFAULTS).bookmarked).toBe('Bookmarked');
    });
});

describe('monsterFilterUrl — filterToParams round-trip', () => {
    it('serializes every FILTER_PARAM_KEYS entry with the lane values', () => {
        const filter = { ...DEFAULTS, name: 'goblin', size: 'Small', type: 'Humanoid', challengeRatingMin: 1, challengeRatingMax: 10, xpMin: 50, xpMax: 1000, bookmarked: 'true' };
        const parsed = new URLSearchParams(filterToParams(filter));
        MONSTER_FILTER_PARAM_KEYS.forEach((key) => {
            expect(parsed.get(key)).toBe(String(filter[key]));
        });
        // Enum axes serialize as their values ('All', never empty strings) —
        // the share-URL shape the acceptance criteria lock.
        expect(parsed.get('size')).toBe('Small');
        expect(parsed.get('bookmarked')).toBe('true');
    });

    it('round-trips a full filter identically', () => {
        const filter = { ...DEFAULTS, name: 'goblin', size: 'Small', type: 'Beast', challengeRatingMin: 0.25, challengeRatingMax: 5, xpMin: 10, xpMax: 2000, bookmarked: 'false' };
        expect(paramsToFilter(search(filterToParams(filter)), DEFAULTS)).toEqual(filter);
    });

    it('round-trips a cleared-numeric sentinel identically (\'\' survives)', () => {
        const filter = { ...DEFAULTS, xpMax: '' };
        expect(paramsToFilter(search(filterToParams(filter)), DEFAULTS)).toEqual(filter);
    });

    it('round-trips a clamped filter identically (garbage never returns via the share row)', () => {
        const clamped = paramsToFilter(search('size=Bogus&type=Bogus&name=' + 'z'.repeat(60)), DEFAULTS);
        const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
        expect(reparsed).toEqual(clamped);
        expect(reparsed.name).toHaveLength(49);
    });
});

describe('monsterFilterUrl — strip/has/reset (Reset/Reveal URL cleanup)', () => {
    const fullFilterQuery = 'name=zzqx&size=All&type=All&challengeRatingMin=0&challengeRatingMax=30&xpMin=0&xpMax=155000&bookmarked=true';

    it('removes every filter param — the empty result re-parses to no filter', () => {
        const stripped = stripFilterParams(search(fullFilterQuery));
        expect(stripped.toString()).toBe('');
        expect(paramsToFilter(stripped, DEFAULTS)).toBeNull();
        expect(hasFilterParams(stripped)).toBe(false);
    });

    it('preserves non-filter params (?index=) — selective removal, never a blanket clear', () => {
        const stripped = stripFilterParams(search(`${fullFilterQuery}&index=goblin`));
        expect([...stripped.entries()]).toEqual([['index', 'goblin']]);
    });

    it('does not mutate the input params', () => {
        const input = search(`${fullFilterQuery}&index=goblin`);
        stripFilterParams(input);
        expect(input.get('name')).toBe('zzqx');
        expect(input.get('index')).toBe('goblin');
    });

    it('hasFilterParams is false for empty and index-only params', () => {
        expect(hasFilterParams(search(''))).toBe(false);
        expect(hasFilterParams(search('index=goblin'))).toBe(false);
    });

    it('hasFilterParams is true for any single filter key', () => {
        expect(hasFilterParams(search('name='))).toBe(true);
        expect(hasFilterParams(search('bookmarked=true'))).toBe(true);
    });

    it('resetUrlParams strips the filter params and preserves ?index=', () => {
        const setSearchParams = vi.fn();
        resetUrlParams(setSearchParams, search(`${fullFilterQuery}&index=goblin`));
        expect(setSearchParams).toHaveBeenCalledTimes(1);
        expect([...setSearchParams.mock.calls[0][0].entries()]).toEqual([['index', 'goblin']]);
    });

    // The no-churn guard: a typed-filter Reset (clean address bar) must not
    // push a duplicate identical history entry.
    it('resetUrlParams skips the URL write when no filter params are present', () => {
        const setSearchParams = vi.fn();
        resetUrlParams(setSearchParams, search(''));
        resetUrlParams(setSearchParams, search('index=goblin'));
        expect(setSearchParams).not.toHaveBeenCalled();
    });
});