// Shared "Bookmarked" filter vocabulary + semantics for the item lanes
// (magic-items, equipment) and the monster lane's filter form (which joined
// the shared import with the share-link parity work, 2026-12-12 run 51 —
// previously it kept its own inline copy of the option set). These lanes
// import this module so the option labels/values and the legacy-value
// carve-out stay defined in one place.

// Option set shared with the monster lane — labels and values must match
// Monster2024FilterControls' bookmarked SelectFilter exactly.
export const BOOKMARKED_FILTER_OPTIONS = [
    { value: 'All', label: 'All' },
    { value: 'true', label: 'Bookmarked Only' },
    { value: 'false', label: 'Not Bookmarked' }
];

// URL-param vocabulary for the bookmarked axis (filterUrl.js + the sibling
// lanes' laneFilterUrl configs): the shared 3-option values PLUS the legacy
// 'Bookmarked' literal, which the lane load paths own normalizing to 'true'
// (same Bookmarked Only meaning — the 2026-12-10 contract). Passing it
// through the URL boundary keeps that normalization reachable from a URL.
export const BOOKMARKED_PARAM_VALUES = [...BOOKMARKED_FILTER_OPTIONS.map((option) => option.value), 'Bookmarked'];

/**
 * Normalize a persisted bookmarked-filter value for the current vocabulary.
 * The pre-refactor filter UIs persisted the literal 'Bookmarked' (meaning
 * Bookmarked Only); the 3-option vocabulary stores 'true' for the same
 * meaning. Lanes normalize on load so the <select> (options All/'true'/'
 * false') displays the option matching the predicate's semantics — the raw
 * legacy value matches NO option, so the select would read back "All"
 * (browser fallback to index 0) while the list showed only bookmarked
 * items. Only the legacy literal changes; every other value passes through.
 *
 * @param {*} value - the filter's bookmarked value as loaded from storage
 * @returns {*} 'true' for the legacy 'Bookmarked'; every other value unchanged
 */
export function normalizeBookmarkedFilterValue(value) {
    return value === 'Bookmarked' ? 'true' : value;
}

/**
 * Bookmark-filter predicate — mirrors useMonsterFilter.showMonster:
 * 'false' is "Not Bookmarked" (hide bookmarked items); 'true' (Bookmarked
 * Only) AND the legacy pre-refactor persisted value 'Bookmarked' (plus any
 * other non-'All' value) require a bookmark; 'All' is a no-op.
 *
 * @param {boolean} itemBookmarked - the item's merged bookmark flag
 * @param {string} filterValue - the filter's bookmarked value
 * @returns {boolean} whether the item passes the bookmarked filter
 */
export function matchesBookmarkedFilter(itemBookmarked, filterValue) {
    if (filterValue === 'false') {
        return !itemBookmarked;
    }
    if (filterValue !== 'All') {
        return !!itemBookmarked;
    }
    return true;
}