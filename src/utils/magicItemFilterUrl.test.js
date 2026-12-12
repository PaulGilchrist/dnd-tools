import { describe, it, expect, vi } from 'vitest';
import {
    MAGIC_ITEM_FILTER_PARAM_KEYS,
    filterToParams,
    paramsToFilter,
    hasFilterParams,
    stripFilterParams,
    resetUrlParams
} from './magicItemFilterUrl';
import {
    MAGIC_ITEM_RARITY_OPTIONS,
    MAGIC_ITEM_TYPE_OPTIONS,
    MAGIC_ITEM_ATTUNEMENT_OPTIONS
} from './magicItemFilterOptions';

// Mirrors defaultFilter (src/components/magic-items/MagicItems.jsx) — the
// lane's loadMagicItemsFilter is the only caller of paramsToFilter.
const DEFAULTS = {
    bookmarked: 'All',
    attunement: 'All',
    name: '',
    rarity: 'All',
    type: 'All'
};

const search = (qs) => new URLSearchParams(qs);

describe('magicItemFilterUrl — paramsToFilter', () => {
    it('returns null when no filter params are present', () => {
        expect(paramsToFilter(search(''), DEFAULTS)).toBeNull();
        expect(paramsToFilter(search('index=bag_of_holding'), DEFAULTS)).toBeNull();
    });

    it('passes well-ranged params through and fills the rest from defaults', () => {
        const filter = paramsToFilter(search('name=rope&rarity=common&type=Potion'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS, name: 'rope', rarity: 'common', type: 'Potion' });
    });

    it('clamps an over-length ?name= param to MAX_NAME_LENGTH', () => {
        const long = 'x'.repeat(60);
        expect(paramsToFilter(search(`name=${long}`), DEFAULTS).name).toBe(long.slice(0, 49));
    });
});

// ad7bc95 parity (bug-spells-enum-filter-params-unvalidated): the select-
// backed axes clamp at the URL boundary to the shared vocabulary (the same
// source MagicItems2024FilterForm renders from), falling back to the lane
// default. Rarity is the discriminating axis: its option VALUES are the
// lowercase rarity strings the data carries — a title-case param ('Rare')
// clamps to All exactly like garbage, because the controlled <select> can
// only represent the lowercase values.
describe('magicItemFilterUrl — enum-vocabulary clamp', () => {
    it('clamps a bogus rarity to the lane default (All)', () => {
        expect(paramsToFilter(search('rarity=Bogus'), DEFAULTS).rarity).toBe('All');
    });

    it('clamps a wrong-case rarity value — the select values are lowercase', () => {
        expect(paramsToFilter(search('rarity=Rare'), DEFAULTS).rarity).toBe('All');
        expect(paramsToFilter(search('rarity=Very%20Rare'), DEFAULTS).rarity).toBe('All');
    });

    it('clamps a bogus type to the lane default (All)', () => {
        expect(paramsToFilter(search('type=Bogus'), DEFAULTS).type).toBe('All');
    });

    it('clamps a bogus attunement to the lane default (All)', () => {
        expect(paramsToFilter(search('attunement=Bogus'), DEFAULTS).attunement).toBe('All');
    });

    // Attunement values are literal text (NOT true/false) — the boolean
    // strings the bookmarked axis uses are not representable here.
    it('clamps true/false attunement values (not part of the vocabulary)', () => {
        expect(paramsToFilter(search('attunement=true'), DEFAULTS).attunement).toBe('All');
    });

    it('clamps a bogus bookmarked to the lane default (All)', () => {
        expect(paramsToFilter(search('bookmarked=Bogus'), DEFAULTS).bookmarked).toBe('All');
    });

    it('clamps ALL bogus enum axes together into one consistent default filter', () => {
        const filter = paramsToFilter(search('rarity=Bogus&type=Bogus&attunement=Bogus&bookmarked=Bogus'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS });
    });

    // The boundary accepts EXACTLY the form's vocabulary: every option value
    // in the shared arrays passes through unchanged — form and URL boundary
    // cannot drift.
    it('passes every shared-vocabulary value through unchanged', () => {
        MAGIC_ITEM_RARITY_OPTIONS.forEach(({ value }) => {
            expect(paramsToFilter(search(`rarity=${encodeURIComponent(value)}`), DEFAULTS).rarity).toBe(value);
        });
        MAGIC_ITEM_TYPE_OPTIONS.forEach((value) => {
            expect(paramsToFilter(search(`type=${encodeURIComponent(value)}`), DEFAULTS).type).toBe(value);
        });
        MAGIC_ITEM_ATTUNEMENT_OPTIONS.forEach((value) => {
            expect(paramsToFilter(search(`attunement=${encodeURIComponent(value)}`), DEFAULTS).attunement).toBe(value);
        });
    });

    // The legacy 'Bookmarked' literal passes through — the lane's load path
    // (MagicItems.jsx loadMagicItemsFilter) owns normalizing it to 'true'.
    it("passes the legacy 'Bookmarked' bookmarked value through (lane normalizes to 'true')", () => {
        expect(paramsToFilter(search('bookmarked=Bookmarked'), DEFAULTS).bookmarked).toBe('Bookmarked');
    });
});

describe('magicItemFilterUrl — filterToParams round-trip', () => {
    it('serializes every FILTER_PARAM_KEYS entry with the lane values', () => {
        const filter = { ...DEFAULTS, name: 'rope', rarity: 'common', type: 'Potion', attunement: 'Not Required', bookmarked: 'true' };
        const parsed = new URLSearchParams(filterToParams(filter));
        MAGIC_ITEM_FILTER_PARAM_KEYS.forEach((key) => {
            expect(parsed.get(key)).toBe(String(filter[key]));
        });
        // Enum axes serialize as their values ('All', never empty strings) —
        // the share-URL shape the acceptance criteria lock.
        expect(parsed.get('rarity')).toBe('common');
        expect(parsed.get('bookmarked')).toBe('true');
    });

    it('round-trips a full filter identically', () => {
        const filter = { ...DEFAULTS, name: 'robe', rarity: 'very rare', type: 'Wondrous Item', attunement: 'Required', bookmarked: 'false' };
        expect(paramsToFilter(search(filterToParams(filter)), DEFAULTS)).toEqual(filter);
    });

    it('round-trips a clamped filter identically (garbage never returns via the share row)', () => {
        const clamped = paramsToFilter(search('rarity=Bogus&type=Bogus&name=' + 'z'.repeat(60)), DEFAULTS);
        const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
        expect(reparsed).toEqual(clamped);
        expect(reparsed.name).toHaveLength(49);
    });
});

describe('magicItemFilterUrl — strip/has/reset (Reset/Reveal URL cleanup)', () => {
    const fullFilterQuery = 'name=zzqx&rarity=All&type=All&attunement=All&bookmarked=true';

    it('removes every filter param — the empty result re-parses to no filter', () => {
        const stripped = stripFilterParams(search(fullFilterQuery));
        expect(stripped.toString()).toBe('');
        expect(paramsToFilter(stripped, DEFAULTS)).toBeNull();
        expect(hasFilterParams(stripped)).toBe(false);
    });

    it('preserves non-filter params (?index=) — selective removal, never a blanket clear', () => {
        const stripped = stripFilterParams(search(`${fullFilterQuery}&index=bag_of_holding`));
        expect([...stripped.entries()]).toEqual([['index', 'bag_of_holding']]);
    });

    it('does not mutate the input params', () => {
        const input = search(`${fullFilterQuery}&index=bag_of_holding`);
        stripFilterParams(input);
        expect(input.get('name')).toBe('zzqx');
        expect(input.get('index')).toBe('bag_of_holding');
    });

    it('hasFilterParams is false for empty and index-only params', () => {
        expect(hasFilterParams(search(''))).toBe(false);
        expect(hasFilterParams(search('index=bag_of_holding'))).toBe(false);
    });

    it('hasFilterParams is true for any single filter key', () => {
        expect(hasFilterParams(search('name='))).toBe(true);
        expect(hasFilterParams(search('bookmarked=true'))).toBe(true);
    });

    it('resetUrlParams strips the filter params and preserves ?index=', () => {
        const setSearchParams = vi.fn();
        resetUrlParams(setSearchParams, search(`${fullFilterQuery}&index=bag_of_holding`));
        expect(setSearchParams).toHaveBeenCalledTimes(1);
        expect([...setSearchParams.mock.calls[0][0].entries()]).toEqual([['index', 'bag_of_holding']]);
    });

    // The no-churn guard: a typed-filter Reset (clean address bar) must not
    // push a duplicate identical history entry.
    it('resetUrlParams skips the URL write when no filter params are present', () => {
        const setSearchParams = vi.fn();
        resetUrlParams(setSearchParams, search(''));
        resetUrlParams(setSearchParams, search('index=bag_of_holding'));
        expect(setSearchParams).not.toHaveBeenCalled();
    });
});