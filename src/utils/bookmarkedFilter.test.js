import { describe, it, expect } from 'vitest';
import { BOOKMARKED_FILTER_OPTIONS, matchesBookmarkedFilter, normalizeBookmarkedFilterValue } from './bookmarkedFilter';

// Locks the bookmarked-filter option vocabulary + predicate semantics shared
// by the magic-items and equipment lanes. The canonical pattern lives in the
// monster lane (Monster2024FilterControls + useMonsterFilter.showMonster);
// the first test below pins the shared option set to the monster lane's
// exact labels/values so the three lanes cannot drift apart silently.

describe('BOOKMARKED_FILTER_OPTIONS', () => {
    it('offers the monster lane\'s three options with identical labels and values', () => {
        // Mirrors Monster2024FilterControls.jsx's bookmarked options array.
        expect(BOOKMARKED_FILTER_OPTIONS).toEqual([
            { value: 'All', label: 'All' },
            { value: 'true', label: 'Bookmarked Only' },
            { value: 'false', label: 'Not Bookmarked' }
        ]);
    });
});

describe('matchesBookmarkedFilter', () => {
    it("'false' (Not Bookmarked) hides bookmarked items and shows unbookmarked ones", () => {
        expect(matchesBookmarkedFilter(true, 'false')).toBe(false);
        expect(matchesBookmarkedFilter(false, 'false')).toBe(true);
    });

    it("'true' (Bookmarked Only) shows bookmarked items only", () => {
        expect(matchesBookmarkedFilter(true, 'true')).toBe(true);
        expect(matchesBookmarkedFilter(false, 'true')).toBe(false);
    });

    it("'false' and 'true' return disjoint sets", () => {
        // The pre-parity monster bug made 'false' return exactly the
        // bookmarked set; guard against that class of inversion here too.
        expect(matchesBookmarkedFilter(true, 'false')).not.toBe(matchesBookmarkedFilter(true, 'true'));
        expect(matchesBookmarkedFilter(false, 'false')).not.toBe(matchesBookmarkedFilter(false, 'true'));
    });

    it("legacy 'Bookmarked' value keeps its Bookmarked Only meaning (carve-out)", () => {
        // The pre-parity magic-items/equipment filter UI persisted the
        // literal 'Bookmarked' (<option>Bookmarked</option>); after adopting
        // the monster vocabulary it must not regress to a no-op or invert.
        expect(matchesBookmarkedFilter(true, 'Bookmarked')).toBe(true);
        expect(matchesBookmarkedFilter(false, 'Bookmarked')).toBe(false);
    });

    it("unknown non-'All' values keep the require-bookmark semantics", () => {
        // Same else-branch semantics as useMonsterFilter.showMonster: any
        // value other than 'All'/'false' requires a bookmark.
        expect(matchesBookmarkedFilter(true, 'Yes')).toBe(true);
        expect(matchesBookmarkedFilter(false, 'Yes')).toBe(false);
    });

    it("'All' shows both bookmarked and unbookmarked items", () => {
        expect(matchesBookmarkedFilter(true, 'All')).toBe(true);
        expect(matchesBookmarkedFilter(false, 'All')).toBe(true);
    });

    it('treats a missing item bookmark flag as unbookmarked', () => {
        // Equipment items reach the predicate via spread merges; the flag
        // can be undefined before bookmark state lands.
        expect(matchesBookmarkedFilter(undefined, 'false')).toBe(true);
        expect(matchesBookmarkedFilter(undefined, 'true')).toBe(false);
        expect(matchesBookmarkedFilter(undefined, 'Bookmarked')).toBe(false);
        expect(matchesBookmarkedFilter(undefined, 'All')).toBe(true);
    });
});

// Load-time normalization: lanes convert the legacy persisted 'Bookmarked'
// value to 'true' when loading a saved filter, so the <select> (options
// All/'true'/'false') displays the option matching the predicate instead of
// falling back to "All". The predicate carve-out above stays as defense-in-
// depth for values that reach showMagicItem/showEquipmentItem/showMonster
// without passing through a lane's load path.
describe('normalizeBookmarkedFilterValue', () => {
    it("converts the legacy 'Bookmarked' value to 'true' (Bookmarked Only)", () => {
        expect(normalizeBookmarkedFilterValue('Bookmarked')).toBe('true');
    });

    it('passes the current vocabulary values through unchanged', () => {
        expect(normalizeBookmarkedFilterValue('All')).toBe('All');
        expect(normalizeBookmarkedFilterValue('true')).toBe('true');
        expect(normalizeBookmarkedFilterValue('false')).toBe('false');
    });

    it('passes missing and unknown values through unchanged (surgical normalization)', () => {
        // undefined reaches the forms' `?? 'All'` fallback; unknown values
        // keep the predicate's require-bookmark semantics — only the legacy
        // literal is rewritten.
        expect(normalizeBookmarkedFilterValue(undefined)).toBeUndefined();
        expect(normalizeBookmarkedFilterValue('Yes')).toBe('Yes');
    });
});