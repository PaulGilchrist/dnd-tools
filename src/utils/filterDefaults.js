// Shared field-wise defaults comparison for the filter lanes — ONE
// implementation of the "is this filter at its defaults?" check (2026-12-13
// QA backlog: the in-form reset control needs the same gate on all four
// lanes). Each lane single-sources its own defaults object (spells:
// spellFilterDefaults.js; monsters: useMonsterFilter.js; magic-items /
// equipment: their lane component) and passes it in — the comparison itself
// is shared, never inlined per lane. The spells lane's lane-specific
// isDefaultSpellFilter (fresh-start hint) delegates here.
// Semantics mirror the original isDefaultSpellFilter: strict per-key
// comparison against the defaults' keys — extra keys are ignored (sanitizeFilter
// drops stale keys at load anyway), and a missing/wrong-shaped value reads as
// non-default via the undefined comparison. Note the cleared-numeric sentinel
// ('') on a numeric axis is structurally non-default (0 !== '') even though
// the predicates treat it as the default — the form state genuinely differs
// from the defaults object, so the reset affordance is owed.

/**
 * True when a filter object equals the lane's defaults on every default key.
 *
 * @param {Object|null} filter - a loaded/saved/live filter object
 * @param {Object} defaults - the lane's canonical default filter
 * @returns {boolean}
 */
export function isDefaultFilter(filter, defaults) {
    return Object.keys(defaults).every((key) => filter?.[key] === defaults[key]);
}