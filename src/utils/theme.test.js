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
 * (theme.css) before ThemeProvider's post-paint effect flipped to dark.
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
// localStorage (RAW string key 'theme'), and a document.body recording the
// setAttribute call. storageThrows mirrors a storage-blocked environment.
function runBootScript({ search = '', stored = null, storageThrows = false } = {}) {
    const attrs = {};
    const body = { setAttribute: (name, value) => { attrs[name] = String(value); } };
    const localStorageStub = {
        getItem: (key) => {
            if (storageThrows) throw new Error('storage disabled');
            return key === 'theme' ? stored : null;
        },
    };
    new Function('window', 'localStorage', 'document', bootScript)(
        { location: { search } },
        localStorageStub,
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
});