// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { matchesBookmarkedFilter, normalizeBookmarkedFilterValue } from './bookmarkedFilter';

// Locks the shared bookmarked-filter predicate + load-time normalization used
// by the magic-items, equipment, and monster lanes. The option vocabulary
// itself (All / 'Bookmarked Only' / 'Not Bookmarked') is pinned by the lane
// form tests (SpellFilter / EquipmentFilterForm / MagicItems2024FilterForm),
// which render real selects from BOOKMARKED_FILTER_OPTIONS; the URL-boundary
// vocabulary is covered behaviorally in filterUrl.test.js.

describe('matchesBookmarkedFilter', () => {
    // 'true' is the current Bookmarked Only value; 'Bookmarked' is the legacy
    // pre-parity persisted literal; 'Yes' is any other non-'All' value. All
    // three take the same require-bookmark branch (mirrors
    // useMonsterFilter.showMonster).
    const requireBookmarkValues = ['true', 'Bookmarked', 'Yes'];

    it("'false' (Not Bookmarked) inverts the bookmark state", () => {
        expect(matchesBookmarkedFilter(true, 'false')).toBe(false);
        expect(matchesBookmarkedFilter(false, 'false')).toBe(true);
    });

    it.each(requireBookmarkValues)("value '%s' requires a bookmark (Bookmarked Only semantics)", (value) => {
        expect(matchesBookmarkedFilter(true, value)).toBe(true);
        expect(matchesBookmarkedFilter(false, value)).toBe(false);
    });

    it("'All' is a no-op and shows both bookmarked and unbookmarked items", () => {
        expect(matchesBookmarkedFilter(true, 'All')).toBe(true);
        expect(matchesBookmarkedFilter(false, 'All')).toBe(true);
    });

    it('treats a missing item bookmark flag as unbookmarked', () => {
        // Equipment items reach the predicate via spread merges; the flag can
        // be undefined before bookmark state lands.
        expect(matchesBookmarkedFilter(undefined, 'false')).toBe(true);
        expect(matchesBookmarkedFilter(undefined, 'true')).toBe(false);
        expect(matchesBookmarkedFilter(undefined, 'All')).toBe(true);
    });
});

describe('normalizeBookmarkedFilterValue', () => {
    // Lanes normalize the legacy persisted literal on load so the <select>
    // (options All/'true'/'false') displays the option matching the
    // predicate instead of falling back to "All".

    it("rewrites the legacy 'Bookmarked' value to 'true' (Bookmarked Only)", () => {
        expect(normalizeBookmarkedFilterValue('Bookmarked')).toBe('true');
    });

    it('passes every other value through unchanged', () => {
        // undefined reaches the forms' `?? 'All'` fallback; unknown values
        // keep the predicate's require-bookmark semantics — only the legacy
        // literal is rewritten.
        for (const value of ['All', 'true', 'false', undefined, 'Yes']) {
            expect(normalizeBookmarkedFilterValue(value)).toBe(value);
        }
    });
});