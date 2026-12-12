import { sanitizeFilter } from './localStorage';
import { clampFilterName } from './filterName';
import { CASTING_TIME_OPTIONS, CLASS_OPTIONS, STATUS_OPTIONS } from './spellFilterOptions';
import { BOOKMARKED_FILTER_OPTIONS } from './bookmarkedFilter';

// Filter fields that can round-trip through the URL (Plan 03, item 6).
// 'bookmarked' joins with the spells lane's bookmark-filter parity work
// (2026-12-11): the share row carries the same 3-option axis the sibling
// lanes' filter forms expose; the lane normalizes legacy values on load.
const FILTER_PARAM_KEYS = ['name', 'class', 'levelMin', 'levelMax', 'castingTime', 'status', 'bookmarked'];

// Bookmarked URL vocabulary: the shared 3-option values (All/'true'/'false')
// PLUS the legacy 'Bookmarked' literal, which the lane's load path owns
// normalizing to 'true' (same Bookmarked Only meaning — 2026-12-10 contract).
// Passing it through here keeps that normalization reachable from a URL.
const BOOKMARKED_PARAM_VALUES = [...BOOKMARKED_FILTER_OPTIONS.map((option) => option.value), 'Bookmarked'];

/**
 * Clamp an enum-valued filter param to the lane's known vocabulary. An unknown
 * value (hand-built URL, typo'd or corrupted shared link) falls back to the
 * lane default, so the URL boundary can never produce a filter state the
 * controlled <select> cannot represent — the same URL-vs-UI parity discipline
 * the levelMax/name clamps below apply to the numeric and name axes.
 *
 * @param {*} value - the raw param value (always a string from URLSearchParams)
 * @param {string[]} options - the allowed vocabulary (value === label)
 * @param {*} fallback - the lane default for this axis
 * @returns {*} value when it is in the vocabulary, otherwise fallback
 */
function clampEnumParam(value, options, fallback) {
    return options.includes(value) ? value : fallback;
}

/**
 * Serialize a filter object to a URL query string (shareable deep link).
 */
export function filterToParams(filter) {
    const params = new URLSearchParams();
    FILTER_PARAM_KEYS.forEach((key) => params.set(key, String(filter[key])));
    return params.toString();
}

/**
 * True when the params carry at least one filter field — the presence check
 * shared by paramsToFilter (the load path) and the lanes' Reset path (skip
 * the URL write when the address bar carries no filter params — no history
 * churn on the typed-filter case).
 */
export function hasFilterParams(searchParams) {
    return FILTER_PARAM_KEYS.some((key) => searchParams.get(key) !== null);
}

/**
 * Parse filter fields out of URL search params. Returns null when no filter
 * params are present (so callers can fall back to localStorage/defaults).
 * URL takes precedence over stored state on load.
 */
export function paramsToFilter(searchParams, defaults) {
    if (!hasFilterParams(searchParams)) {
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
    // URL-vs-UI enum-vocabulary parity (bug-spells-enum-filter-params-
    // unvalidated): castingTime/class/status/bookmarked are select-backed axes
    // with a fixed option vocabulary. These params used to pass through
    // untouched, so a hand-built URL (?castingTime=Bogus) produced a filter
    // state the controlled <select> cannot represent: the select falls back to
    // its first option ("All") while the effective filter diverges — the
    // castingTime/class predicates exclude EVERYTHING (0 cards) and the status
    // predicate silently no-ops — and the garbage persisted to localStorage.
    // Clamp each to its shared vocabulary (the same source SpellFilter.jsx
    // renders from), falling back to the lane default, so the effective filter,
    // the displayed selects, and the persisted key always agree. The legacy
    // 'Bookmarked' literal passes through — the lane's load path owns its
    // normalization to 'true'.
    if (values.castingTime !== undefined) {
        values.castingTime = clampEnumParam(values.castingTime, CASTING_TIME_OPTIONS, defaults.castingTime);
    }
    if (values.class !== undefined) {
        values.class = clampEnumParam(values.class, CLASS_OPTIONS, defaults.class);
    }
    if (values.status !== undefined) {
        values.status = clampEnumParam(values.status, STATUS_OPTIONS, defaults.status);
    }
    if (values.bookmarked !== undefined) {
        values.bookmarked = clampEnumParam(values.bookmarked, BOOKMARKED_PARAM_VALUES, defaults.bookmarked);
    }
    return sanitizeFilter(defaults, values);
}

/**
 * Strip every filter param from a COPY of the given URLSearchParams — the
 * Reset path's URL cleanup. Non-filter params (?index= expansion targets and
 * any future keys) survive: selective removal keyed on FILTER_PARAM_KEYS,
 * never a blanket clear, mirroring normalizeNameParam's sibling-preservation
 * contract. The input params are untouched.
 */
export function stripFilterParams(searchParams) {
    const next = new URLSearchParams(searchParams);
    FILTER_PARAM_KEYS.forEach((key) => next.delete(key));
    return next;
}

/**
 * Normalize the address bar's `?name=` param after clamping (2026-12-10 QA).
 * An over-length param clamps into the filter via paramsToFilter, but the raw
 * value stayed in the URL — misrepresenting the active filter. Rewrite the
 * param to its clamped value once at load, mirroring ThemeContext's
 * consumeThemeParam: history.replaceState passes through the EXISTING history
 * state (React Router's usr/idx position entry lives there — nulling it
 * breaks back/forward), and only the name param is rewritten so sibling
 * params (?index= etc.) survive. The router's in-memory location is
 * unaffected, so ?index= consumers on the same URL keep working. Encoding
 * matches filterToParams (URLSearchParams.toString). Idempotent: a second
 * call (StrictMode double-effect, or a reload of the clamped URL) finds the
 * param within bounds and rewrites nothing.
 */
export function normalizeNameParam() {
    try {
        const params = new URLSearchParams(window.location.search);
        const raw = params.get('name');
        if (raw === null) {
            return;
        }
        const clamped = clampFilterName(raw);
        if (clamped === raw) {
            return; // Within bounds — leave the URL byte-identical (no churn)
        }
        params.set('name', clamped);
        window.history.replaceState(
            window.history.state,
            '',
            `${window.location.pathname}?${params.toString()}${window.location.hash}`
        );
    } catch {
        /* non-browser env (tests) — nothing to normalize */
    }
}