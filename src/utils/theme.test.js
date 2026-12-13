// @maintained-by-ai 2026-12-13
/**
 * Theme resolution contract — single-sourced in utils/theme.js and mirrored
 * pre-paint by the inline boot script in index.html (an inline script cannot
 * import modules). Two locks:
 *  1. resolveTheme() unit contract: param wins → RAW-string stored → dark.
 *  2. The SHIPPED index.html script text, executed against the same case
 *     matrix — every expected is a literal pinned on BOTH sides, so the
 *     mirror cannot silently diverge from the source of truth.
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

// Case matrix — the distinct resolveTheme branches, shared by BOTH suites so
// the mirror is checked against the source of truth on exactly these cases.
// Stored-value rows cover the RAW-string contract: strict ==='light' gates
// (wrong-case 'Light') and never-JSON.parse (a JSON-encoded "light" string
// must NOT count as light).
const MATRIX = [
    { name: 'no param, no stored value', search: '', stored: null, expected: 'dark' },
    { name: 'no param, stored dark', search: '', stored: 'dark', expected: 'dark' },
    { name: 'no param, stored light', search: '', stored: 'light', expected: 'light' },
    { name: 'wrong-case stored (Light) is not light — strict compare', search: '', stored: 'Light', expected: 'dark' },
    { name: 'JSON-encoded light string is not the RAW value — never JSON.parse', search: '', stored: '"light"', expected: 'dark' },
    { name: 'param light beats stored dark', search: '?theme=light', stored: 'dark', expected: 'light' },
    { name: 'param dark beats stored light', search: '?theme=dark', stored: 'light', expected: 'dark' },
];

// Redirect-flow matrix (GH-Pages: sessionStorage.redirect carries the deep
// link the restore script has NOT applied yet when the boot runs).
const REDIRECT_MATRIX = [
    { name: 'redirect ?theme=light beats stored dark', search: '', stored: 'dark', redirect: '/dnd-tools/spells?theme=light&index=fire-bolt', expected: 'light' },
    { name: 'redirect ?theme=dark beats stored light', search: '', stored: 'light', redirect: '/dnd-tools/spells?theme=dark', expected: 'dark' },
    { name: 'redirect with a non-theme query keeps stored dark', search: '', stored: 'dark', redirect: '/dnd-tools/spells?index=fire-bolt', expected: 'dark' },
    { name: 'redirect without any query keeps stored light', search: '', stored: 'light', redirect: '/dnd-tools/spells', expected: 'light' },
    { name: 'invalid redirect param falls back to stored light', search: '', stored: 'light', redirect: '/dnd-tools/spells?theme=banana', expected: 'light' },
    { name: 'current param beats the redirect param (direct load wins)', search: '?theme=dark', stored: 'light', redirect: '/dnd-tools/spells?theme=light', expected: 'dark' },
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

    MATRIX.forEach(({ name, search, stored, expected }) => {
        it(`paints ${expected} — ${name}`, () => {
            expect(runBootScript({ search, stored })).toBe(expected);
        });
    });

    it('survives a throwing localStorage and still paints the dark default', () => {
        expect(runBootScript({ search: '?theme=banana', storageThrows: true })).toBe('dark');
        // The param path must not touch storage at all (a storage read before
        // the param check would throw and force the dark default).
        expect(runBootScript({ search: '?theme=light', storageThrows: true })).toBe('light');
    });

    REDIRECT_MATRIX.forEach(({ name, search, stored, redirect, expected }) => {
        it(`paints ${expected} — ${name}`, () => {
            expect(runBootScript({ search, stored, redirect })).toBe(expected);
        });
    });

    it('never consumes the redirect key (the restore script owns it)', () => {
        // Reading the redirect is behaviorally locked by the matrix above;
        // what no behavioral test can see is a destructive call — a
        // removeItem/setItem inside the boot's try/catch would be swallowed
        // and the theme still paint correctly. Lock the absence of any write
        // or delete on sessionStorage: the inline restore script below the
        // boot is the sole owner of the key.
        expect(bootScript).not.toMatch(/sessionStorage\.(removeItem|setItem|clear)\b/);
        expect(bootScript).not.toMatch(/delete\s+sessionStorage/);
    });
});
