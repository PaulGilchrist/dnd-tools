/**
 * Theme resolution contract — single-sourced in utils/theme.js and mirrored
 * pre-paint by the inline boot script in index.html (an inline script cannot
 * import modules). Two locks:
 *  1. resolveTheme() unit contract: param wins → RAW-string stored → dark.
 *  2. The SHIPPED index.html script text, executed against the same case
 *     matrix — the mirror cannot silently diverge from the source of truth.
 *
 * Regression class locked here: the run-17 OS-light cold-load flash — the
 * first styled frame rendered the body:not([data-theme]) light fallback
 * (theme.css) before ThemeProvider's post-paint effect flipped to dark —
 * and the run-44 GH-Pages redirect-flow flash (the boot script could not
 * see a `?theme=` param carried by `sessionStorage.redirect`, which the
 * restore script applies only AFTER the boot runs).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveTheme } from './theme';

// src/utils/ → repo root (same depth pattern as monsterImages.test.js).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');

// The boot script is the inline <script> carrying data-theme (the redirect
// script at the end of <body> does not).
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const bootScript = inlineScripts.find((script) => script.includes('data-theme'));

// Execute the shipped script text with stubbed globals — window/location,
// localStorage (RAW string key 'theme'), sessionStorage (RAW 'redirect' key,
// the GH-Pages deep-link the restore script has not applied yet), and a
// document.body recording the setAttribute call. storageThrows mirrors a
// storage-blocked environment.
function runBootScript({ search = '', stored = null, redirect = null, storageThrows = false } = {}) {
    const attrs = {};
    const body = { setAttribute: (name, value) => { attrs[name] = String(value); } };
    const localStorageStub = {
        getItem: (key) => {
            if (storageThrows) throw new Error('storage disabled');
            return key === 'theme' ? stored : null;
        },
    };
    const sessionStorageStub = {
        getItem: (key) => (key === 'redirect' ? redirect : null),
    };
    new Function('window', 'localStorage', 'sessionStorage', 'document', bootScript)(
        { location: { search } },
        localStorageStub,
        sessionStorageStub,
        { body }
    );
    return attrs['data-theme'];
}

// Case matrix — every input class the contract names, shared by BOTH suites
// so the mirror is checked against the source of truth on exactly these
// cases.
const MATRIX = [
    { name: 'no param, no stored value', search: '', stored: null, expected: 'dark' },
    { name: 'no param, stored dark', search: '', stored: 'dark', expected: 'dark' },
    { name: 'no param, stored light', search: '', stored: 'light', expected: 'light' },
    { name: 'corrupt stored (banana)', search: '', stored: 'banana', expected: 'dark' },
    { name: 'wrong-case stored (Light)', search: '', stored: 'Light', expected: 'dark' },
    { name: 'JSON-garbage stored', search: '', stored: '{"theme":"light"}', expected: 'dark' },
    { name: 'JSON-encoded light string is not the RAW value', search: '', stored: '"light"', expected: 'dark' },
    { name: 'param light beats stored dark', search: '?theme=light', stored: 'dark', expected: 'light' },
    { name: 'param dark beats stored light', search: '?theme=dark', stored: 'light', expected: 'dark' },
    { name: 'garbage param falls back to stored light', search: '?theme=banana', stored: 'light', expected: 'light' },
    { name: 'garbage param falls back to dark', search: '?theme=banana', stored: null, expected: 'dark' },
    { name: 'empty param falls back to stored', search: '?theme=', stored: 'dark', expected: 'dark' },
    { name: 'param co-existing with ?index=', search: '?theme=light&index=fire-bolt', stored: 'dark', expected: 'light' },
];

// Redirect-flow matrix (GH-Pages: sessionStorage.redirect carries the deep
// link the restore script has NOT applied yet when the boot runs) — cases
// where the boot must mirror resolveTheme over the REDIRECT target's search
// string. mirrorSearch is the search resolveTheme must be called with to
// produce expected (the boot's effective search for that case) — the
// divergence check runs the boot against resolveTheme(mirrorSearch, stored).
const REDIRECT_MATRIX = [
    { name: 'redirect ?theme=light beats stored dark', search: '', stored: 'dark', redirect: '/dnd-tools/spells?theme=light&index=fire-bolt', mirrorSearch: '?theme=light&index=fire-bolt', expected: 'light' },
    { name: 'redirect ?theme=dark beats stored light', search: '', stored: 'light', redirect: '/dnd-tools/spells?theme=dark', mirrorSearch: '?theme=dark', expected: 'dark' },
    { name: 'redirect without a theme param keeps stored dark', search: '', stored: 'dark', redirect: '/dnd-tools/spells?index=fire-bolt', mirrorSearch: '?index=fire-bolt', expected: 'dark' },
    { name: 'redirect without any query keeps stored light', search: '', stored: 'light', redirect: '/dnd-tools/spells', mirrorSearch: '', expected: 'light' },
    { name: 'invalid redirect param falls back to stored light', search: '', stored: 'light', redirect: '/dnd-tools/spells?theme=banana', mirrorSearch: '?theme=banana', expected: 'light' },
    { name: 'invalid redirect param falls back to dark with no stored value', search: '', stored: null, redirect: '/dnd-tools/spells?theme=banana', mirrorSearch: '?theme=banana', expected: 'dark' },
    { name: 'current param beats the redirect param (direct load wins)', search: '?theme=dark', stored: 'light', redirect: '/dnd-tools/spells?theme=light', mirrorSearch: '?theme=dark', expected: 'dark' },
    { name: 'no redirect key keeps the direct-load contract', search: '?theme=light', stored: 'dark', redirect: null, mirrorSearch: '?theme=light', expected: 'light' },
];

describe('resolveTheme', () => {
    it.each(MATRIX)('$name', ({ search, stored, expected }) => {
        expect(resolveTheme(search, stored)).toBe(expected);
    });
});

describe('index.html pre-paint boot script', () => {
    it('exists and sits in <body> before the deferred module script', () => {
        expect(bootScript, 'no inline script carrying data-theme found in index.html').toBeDefined();
        const bodyIdx = html.indexOf('<body>');
        const bootIdx = html.indexOf(bootScript);
        const moduleIdx = html.indexOf('<script type="module"');
        expect(bodyIdx).toBeGreaterThan(-1);
        // document.body must exist when the script runs (parser inside <body>),
        // and it must run before the deferred module script (post-parse only).
        expect(bootIdx).toBeGreaterThan(bodyIdx);
        expect(moduleIdx).toBeGreaterThan(-1);
        expect(bootIdx).toBeLessThan(moduleIdx);
    });

    it('names the source of truth on both sides (sync comments)', () => {
        expect(bootScript).toContain('src/utils/theme.js');
        const themeSource = readFileSync(resolve(ROOT, 'src', 'utils', 'theme.js'), 'utf8');
        expect(themeSource).toContain('index.html');
    });

    MATRIX.forEach(({ name, search, stored, expected }) => {
        it(`paints ${expected} — ${name}`, () => {
            expect(runBootScript({ search, stored })).toBe(expected);
        });
    });

    it('agrees with resolveTheme on every matrix case (no silent divergence)', () => {
        MATRIX.forEach(({ search, stored }) => {
            expect(runBootScript({ search, stored })).toBe(resolveTheme(search, stored));
        });
    });

    it('survives a throwing localStorage and still paints the dark default', () => {
        expect(runBootScript({ search: '?theme=banana', storageThrows: true })).toBe('dark');
        // The param path must not touch storage at all.
        expect(runBootScript({ search: '?theme=light', storageThrows: true })).toBe('light');
    });

    REDIRECT_MATRIX.forEach(({ name, search, stored, redirect, expected }) => {
        it(`paints ${expected} — ${name}`, () => {
            expect(runBootScript({ search, stored, redirect })).toBe(expected);
        });
    });

    it('agrees with resolveTheme on every redirect-matrix case (mirror over the redirect target)', () => {
        REDIRECT_MATRIX.forEach(({ search, stored, redirect, mirrorSearch, expected }) => {
            expect(runBootScript({ search, stored, redirect })).toBe(resolveTheme(mirrorSearch, stored));
            expect(runBootScript({ search, stored, redirect })).toBe(expected);
        });
    });

    it('never consumes the redirect key (the restore script owns it)', () => {
        // The shipped script must READ the redirect but never delete it —
        // the inline restore script below the boot is the sole owner. Lock
        // both the read path and the absence of any delete/setItem call.
        expect(bootScript).toContain("sessionStorage.getItem('redirect')");
        expect(bootScript).not.toMatch(/sessionStorage\.(removeItem|setItem|clear)/);
        expect(bootScript).not.toMatch(/delete\s+sessionStorage/);
    });
});