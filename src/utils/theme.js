// Theme resolution contract — SINGLE SOURCE OF TRUTH for the initial theme:
// a `?theme=` URL param of exactly 'light' or 'dark' wins, then the persisted
// RAW-string choice, then the dark default. The `theme` localStorage key
// (LOCAL_STORAGE_KEYS.THEME) is a RAW string — getLocalStorageString class,
// NEVER JSON.parse it — and gates on strict `=== 'light'`, so corrupt,
// wrong-case, or JSON-garbage values all resolve to dark with no crash.
// Mirrors dnd-campaign-suite's `data-theme` model.
//
// The pre-paint boot script in index.html MIRRORS this logic: an inline
// <script> cannot import modules, so BOTH sides carry sync comments naming
// this file, and theme.test.js executes the shipped index.html script text
// against resolveTheme() over the shared case matrix — the two cannot
// silently diverge. If you change the contract here, update the mirror and
// re-run theme.test.js. The boot script additionally reads the GH-Pages
// `sessionStorage.redirect` target's search string (the restore script
// applies it only after the boot runs) — the React side needs no redirect
// branch because ThemeProvider mounts after the restore, so its
// window.location.search is already the target's.

/**
 * Resolve the initial theme from the URL search string and the RAW-string
 * localStorage value.
 *
 * @param {string} [search] - window.location.search (e.g. '?theme=light&index=fire-bolt')
 * @param {string|null} [stored] - the RAW `theme` localStorage value, or null when absent
 * @returns {'light'|'dark'} the param when it is exactly 'light'/'dark';
 *   otherwise 'light' only when the stored value is exactly 'light';
 *   otherwise 'dark' (the app default)
 */
export function resolveTheme(search, stored) {
    const param = new URLSearchParams(search).get('theme');
    if (param === 'light' || param === 'dark') {
        return param;
    }
    return stored === 'light' ? 'light' : 'dark';
}