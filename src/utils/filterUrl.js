import { sanitizeFilter } from './localStorage';
import { clampFilterName } from './filterName';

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
    // URL-vs-UI level-range clamp parity (2026-12-10 QA run 5): SpellFilter's
    // levelMax handler coerces with `parseInt(v) || 9`, so typing 0 into the
    // UI falls back to the default 9 — levelMax=0 is a state the UI can never
    // produce, while ?levelMax=0 persisted min>max unclamped here. Clamp the
    // same way so URL and UI agree. Number('') is 0, so an empty param clamps
    // too, mirroring the handler's NaN || 9 path. Garbage (NaN) still flows to
    // sanitizeFilter's repair+warn, and inverted NON-zero ranges (e.g. 9/5)
    // pass through — the UI allows those too (no general min/max clamp).
    if (values.levelMax === 0) {
        values.levelMax = defaults.levelMax;
    }
    // URL-vs-UI name-length parity (2026-12-10 QA): the name input's
    // maxLength is MAX_NAME_LENGTH, so typing can never produce a name the
    // length validation rejects — but ?name= bypassed maxLength, rendered the
    // "Name should be less than 50 characters" alert, AND persisted the
    // over-length value, re-showing the alert on the next bare visit. Clamp
    // at the URL boundary so the param yields exactly the filter state the
    // maxLength-bound input can produce.
    if (values.name !== undefined) {
        values.name = clampFilterName(values.name);
    }
    return sanitizeFilter(defaults, values);
}