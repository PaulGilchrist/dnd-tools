// Single source for the spells lane's filter defaults (the
// spellFilterOptions.js single-sourcing pattern): the lane itself
// (Spells.jsx load/reset paths) and the version-switch fresh-filter hint
// (FilterFreshStartNotice) both consume this, so the hint's "the outgoing
// filter was default" check cannot drift from the filter the lane seeds.

export const DEFAULT_SPELL_FILTER = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked: 'All' };

/**
 * True when a saved filter object equals the defaults on every default key —
 * the "nothing was typed/selected" check for the fresh-filter hint (a
 * defaults-to-defaults version flip loses nothing). Extra keys are ignored
 * (sanitizeFilter drops stale keys at load anyway); a missing/wrong-shaped
 * value reads as non-default via the undefined comparison.
 *
 * @param {Object|null} filter - a loaded/saved filter object
 * @returns {boolean}
 */
export function isDefaultSpellFilter(filter) {
    return Object.keys(DEFAULT_SPELL_FILTER).every((key) => filter?.[key] === DEFAULT_SPELL_FILTER[key]);
}