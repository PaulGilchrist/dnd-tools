// Card-expansion ?index= param writer for the four filter lanes' expandCard
// (2026-12-12 run-60 backlog — the address bar as a faithful shareable
// snapshot of the current view). Expand MERGES index into the existing params
// and collapse strips ONLY index, so sibling params — the filter params a
// share link arrives with — survive both directions. The old writes
// (setSearchParams({ index }) / setSearchParams({})) REPLACED the whole query
// string, dropping the active filter from the address bar on manual
// expand/collapse (React state + the lane key kept it, so the roster and the
// Copy-link share row were unaffected — a URL-representation divergence).
//
// Consumed through React Router's setSearchParams UPDATER form
// (prev => next, verified against the installed 7.18.7 dist) so the write is
// atomic against the router's current params — the PlayerClasses.jsx
// setInnerParam pattern. The input params are never mutated: same copy
// discipline as stripFilterParams (filterUrl.js / laneFilterUrl.js).
//
// Clean-URL contract: collapsing an index-only URL yields an EMPTY
// URLSearchParams — the router's createPath drops a bare "?" search, so the
// address bar lands clean (no stray "?", no leftover empty params), exactly
// like the old setSearchParams({}) write it replaces.
//
// @param {URLSearchParams} prev - the router's current search params
// @param {string} index - the card index to expand to (the ?index= value)
// @param {boolean} expanded - true = merge ?index=, false = strip only ?index=
// @returns {URLSearchParams} the next params (a copy; prev untouched)
export function cardIndexParams(prev, index, expanded) {
    const next = new URLSearchParams(prev);
    if (expanded) {
        next.set('index', index);
    } else {
        next.delete('index');
    }
    return next;
}

// Read side of the same contract: the shown card IS the ?index= param,
// normalized to card-index form (spaces/'+' → hyphens, matching the card ids
// the lanes render). Deriving the shown card from the params — never copying
// it into lane state — is what keeps the URL the source of truth for
// expansion on Back/Forward (2026-12-12 run-61 backlog: the magic-items and
// equipment lanes copied ?index= into a useState and the copy diverged from
// the address bar — Back to a param-less entry left the card expanded).
//
// @param {URLSearchParams} searchParams - the router's current search params
// @returns {string} the card index to expand ('' when no ?index= is present)
export function cardIndexFromParams(searchParams) {
    return (searchParams.get('index') || '').replace(/[\s+]/g, '-');
}
