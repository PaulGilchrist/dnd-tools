import { sanitizeFilter } from './localStorage';

// Filter fields that can round-trip through the URL (Plan 03, item 6).
const FILTER_PARAM_KEYS = ['name', 'class', 'levelMin', 'levelMax', 'castingTime', 'status'];

/**
 * Serialize a filter object to a URL query string (shareable deep link).
 */
export function filterToParams(filter) {
    const params = new URLSearchParams();
    FILTER_PARAM_KEYS.forEach((key) => params.set(key, String(filter[key])));
    return params.toString();
}

/**
 * Parse filter fields out of URL search params. Returns null when no filter
 * params are present (so callers can fall back to localStorage/defaults).
 * URL takes precedence over stored state on load.
 */
export function paramsToFilter(searchParams, defaults) {
    const present = FILTER_PARAM_KEYS.some((key) => searchParams.get(key) !== null);
    if (!present) {
        return null;
    }
    const values = {};
    FILTER_PARAM_KEYS.forEach((key) => {
        const raw = searchParams.get(key);
        if (raw !== null) {
            values[key] = raw;
        }
    });
    if (values.levelMin !== undefined) {
        values.levelMin = Number(values.levelMin);
    }
    if (values.levelMax !== undefined) {
        values.levelMax = Number(values.levelMax);
    }
    return sanitizeFilter(defaults, values);
}