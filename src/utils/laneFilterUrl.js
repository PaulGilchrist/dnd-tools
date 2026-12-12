import { sanitizeFilter } from './localStorage';
import { clampFilterName } from './filterName';
import { clampEnumParam } from './filterUrl';

// Generic filter-URL handler factory for the sibling filter lanes
// (monsters / magic-items / equipment) — the share-link parity work
// (2026-12-12 run 51 backlog) generalizes the spells lane's filterUrl.js
// contract to per-lane key sets and vocabularies:
//   - filterToParams: share-row serialization (every key, `All` enum values,
//     never empty enum strings),
//   - paramsToFilter: URL-first load with the URL-boundary clamps — enum
//     vocabulary clamps (ad7bc95 parity), MAX_NAME_LENGTH name clamp, and
//     numeric coercion where an empty param keeps the '' cleared-input
//     sentinel the lanes' number handlers store (garbage flows to
//     sanitizeFilter's Number.isFinite repair),
//   - hasFilterParams / stripFilterParams / resetUrlParams: the Reset/Reveal
//     URL cleanup with the no-churn guard.
// The spells lane keeps its own module (filterUrl.js): its levelMax=0 clamp
// and level-range semantics are lane-specific. One config per lane
// (monsterFilterUrl.js / magicItemFilterUrl.js / equipmentFilterUrl.js)
// single-sources the keys + vocabularies the lane's share row, URL load, and
// Reset strip all consume — the form-side vocabularies live in the matching
// *FilterOptions.js modules the filter forms render from.

/**
 * Build the filter-URL handler bundle for one lane.
 *
 * @param {Object} config
 * @param {string[]} config.keys - the lane's FILTER_PARAM_KEYS (filter fields
 *   that round-trip through the URL, share-row order included)
 * @param {Object.<string, string[]>} [config.enumOptions] - per-axis allowed
 *   vocabulary (select-backed axes; the bookmarked axis carries
 *   BOOKMARKED_PARAM_VALUES including the legacy 'Bookmarked' literal)
 * @param {string[]} [config.numericKeys] - number-input axes coerced with
 *   Number(); an empty param keeps '' (the cleared-input sentinel the lane's
 *   handlers store — showMonster maps it to the documented default), garbage
 *   reaches sanitizeFilter's Number.isFinite repair
 * @returns {{ filterToParams: Function, hasFilterParams: Function, paramsToFilter: Function, stripFilterParams: Function, resetUrlParams: Function }}
 */
export function createLaneFilterUrl({ keys, enumOptions = {}, numericKeys = [] }) {
    /**
     * Serialize a filter object to a URL query string (shareable deep link).
     */
    const filterToParams = (filter) => {
        const params = new URLSearchParams();
        keys.forEach((key) => params.set(key, String(filter[key])));
        return params.toString();
    };

    /**
     * True when the params carry at least one filter field — the presence
     * check shared by paramsToFilter (the load path) and resetUrlParams (the
     * lanes' Reset path: skip the URL write when the address bar carries no
     * filter params — no history churn on the typed-filter case).
     */
    const hasFilterParams = (searchParams) => keys.some((key) => searchParams.get(key) !== null);

    /**
     * Parse filter fields out of URL search params, clamped to the lane's
     * vocabulary/numeric contracts. Returns null when no filter params are
     * present (so callers can fall back to localStorage/defaults). URL takes
     * precedence over stored state on load.
     */
    const paramsToFilter = (searchParams, defaults) => {
        if (!hasFilterParams(searchParams)) {
            return null;
        }
        const values = {};
        keys.forEach((key) => {
            const raw = searchParams.get(key);
            if (raw !== null) {
                values[key] = raw;
            }
        });
        numericKeys.forEach((key) => {
            if (values[key] !== undefined) {
                // Empty param -> the '' cleared-input sentinel (the lane's
                // number handlers store '' for a cleared field and map it to
                // the documented default); garbage -> NaN, which
                // sanitizeFilter's Number.isFinite guard repairs to the lane
                // default with its warn. Inverted NON-zero ranges pass
                // through — the UI allows them too (no general min/max
                // clamp), matching the lane's own form behavior exactly.
                values[key] = values[key] === '' ? '' : Number(values[key]);
            }
        });
        Object.entries(enumOptions).forEach(([key, options]) => {
            if (values[key] !== undefined) {
                values[key] = clampEnumParam(values[key], options, defaults[key]);
            }
        });
        // Name-length parity (spells filterUrl.js): the input's maxLength is
        // MAX_NAME_LENGTH, so the param yields exactly the filter state the
        // maxLength-bound input can produce.
        if (values.name !== undefined) {
            values.name = clampFilterName(values.name);
        }
        return sanitizeFilter(defaults, values);
    };

    /**
     * Strip every filter param from a COPY of the given URLSearchParams —
     * non-filter params (?index= expansion targets and any future keys)
     * survive: selective removal keyed on the lane's keys, never a blanket
     * clear. The input params are untouched.
     */
    const stripFilterParams = (searchParams) => {
        const next = new URLSearchParams(searchParams);
        keys.forEach((key) => next.delete(key));
        return next;
    };

    /**
     * Reset/Reveal URL cleanup with the no-churn guard (spells
     * resetSpellFilters parity): only write when the address bar actually
     * carries filter params — a typed-filter Reset never pushes a duplicate
     * history entry.
     */
    const resetUrlParams = (setSearchParams, searchParams) => {
        if (hasFilterParams(searchParams)) {
            setSearchParams(stripFilterParams(searchParams));
        }
    };

    return { filterToParams, hasFilterParams, paramsToFilter, stripFilterParams, resetUrlParams };
}