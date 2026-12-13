// @maintained-by-ai 2026-12-13
/**
 * Print-token face-coverage lock — the light-theme print-ink bug
 * (bug-light-theme-print-ink-shadowed, fixed 2026-12-11).
 *
 * theme.css declares the light face's tokens on BODY ([data-theme="light"],
 * set on document.body by ThemeContext) and the no-JS fallback on
 * body:not([data-theme]). Custom properties resolve at the element where
 * they are DECLARED, so a body-level token declaration shadows an
 * html-level (:root) one for every descendant — print.css's `:root`
 * @media-print override never reached body's --color-header, and the light
 * theme printed headings/stat-block labels light-green rgb(123,200,123) on
 * white (2.02:1), while the dark theme (no body-level declaration)
 * correctly inherited the print black from :root.
 *
 * The fix re-declares the print token block on all three faces:
 * `:root, [data-theme], body:not([data-theme])`. `[data-theme]` (0,1,0)
 * TIES the light-face block and wins on import order (main.jsx loads
 * theme.css → index.css → print.css, last); `body:not([data-theme])`
 * (0,1,1) ties the fallback face likewise. A bare `body` selector would
 * lose on specificity regardless of order.
 *
 * jsdom never applies stylesheets, so this locks the fix at the source
 * level — the read-the-shipped-artifact pattern of theme.tokens.test.js /
 * spellBadgeContrast.test.js. The required print faces are DERIVED from
 * theme.css's actual --color-header declarations, so a future theme face
 * under any [data-theme…] or body… selector fails the lock until print
 * covers it.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/styles/ → repo root (same depth as theme.tokens.test.js).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const themeCss = readFileSync(resolve(ROOT, 'src', 'styles', 'theme.css'), 'utf8');
const printCss = readFileSync(resolve(ROOT, 'src', 'styles', 'print.css'), 'utf8');

// Strip CSS comments so prose mentioning selectors never matches — the
// header comments in both files name these very selectors.
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// Flat declaration blocks, spellBadgeContrast.test.js convention: a
// selector part followed by `{`, closed by the first `}` (no nested braces
// inside declaration lists; blocks nested in @media still match — the
// @media wrapper itself simply never does).
const blocksFor = (css, predicate) => {
    const out = [];
    for (const m of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selector = m[1].replace(/\s+/g, ' ').trim();
        if (predicate(selector, m[2], m.index)) out.push({ selector, decls: m[2], index: m.index });
    }
    return out;
};

// The print token block: the (single) rule whose declarations map
// --color-header to print ink.
const printTokenBlocks = blocksFor(printCss, (_sel, decls) => /--color-header\s*:/.test(decls));

// Every theme.css face that declares --color-header, mapped to the print
// coverage face that must tie it: custom properties resolve where they are
// DECLARED, so any body-level declaration shadows the :root print override
// unless print re-declares on the matching face. An unknown selector shape
// maps to null and fails the lock deliberately — revisit it then.
const requiredCoverageFace = (selector) => {
    if (selector === ':root') return ':root';
    if (selector.startsWith('[data-theme')) return '[data-theme]';
    if (selector.startsWith('body')) return 'body:not([data-theme])';
    return null;
};
const headerThemeFaces = blocksFor(themeCss, (_sel, decls) => /--color-header\s*:/.test(decls))
    .map(({ selector }) => selector);

describe('print token block covers every theme face (light-theme print-ink lock)', () => {
    it('is a single block inside @media print and keeps the print-ink values', () => {
        expect(
            printTokenBlocks.length,
            'print.css must declare --color-header in exactly one token block'
        ).toBe(1);
        expect(
            printTokenBlocks[0].index,
            'the print token block must sit inside @media print'
        ).toBeGreaterThan(stripComments(printCss).indexOf('@media print'));

        // Non-vacuity: the lock must not go hollow by gutting the block —
        // the print contract's key tokens stay black ink on white surfaces,
        // and the root font drop to 12px survives (the bug file's probe
        // asserts getComputedStyle(documentElement).fontSize === '12px').
        const decls = printTokenBlocks[0].decls;
        for (const token of ['--color-header', '--color-header-inner', '--color-main', '--color-body']) {
            expect(decls, `${token} must print as black`).toMatch(
                new RegExp(`${token}\\s*:\\s*black\\s*;`)
            );
        }
        for (const token of ['--background-color-main', '--background-color-card']) {
            expect(decls, `${token} must print on white`).toMatch(
                new RegExp(`${token}\\s*:\\s*#fff\\s*;`)
            );
        }
        expect(decls, 'print font-size: 12px dropped').toMatch(/font-size\s*:\s*12px\s*;/);
    });

    it('re-declares on every face where theme.css declares --color-header', () => {
        // :root keeps the html-level coverage (dark default + root level);
        // [data-theme] reaches BODY on the dark/light faces (ties the
        // theme.css face blocks and wins on import order — print.css is
        // imported last in main.jsx); body:not([data-theme]) reaches BODY
        // on the no-JS fallback face. A bare `body` part must NOT be the
        // coverage: (0,0,1) loses to theme.css's (0,1,0) light-face block.
        const required = new Set();
        for (const selector of headerThemeFaces) {
            const face = requiredCoverageFace(selector);
            expect(
                face,
                `theme.css declares --color-header on ${selector} — unknown selector ` +
                    'shape, revisit this lock'
            ).not.toBeNull();
            required.add(face);
        }
        expect(
            required,
            'theme.css --color-header faces changed — update the print coverage lock'
        ).toEqual(new Set([':root', '[data-theme]', 'body:not([data-theme])']));

        // Guard so a missing/multiple block reports here too, not as a
        // TypeError on printTokenBlocks[0].
        expect(
            printTokenBlocks.length,
            'print.css must declare --color-header in exactly one token block'
        ).toBe(1);
        const printFaces = new Set(
            printTokenBlocks[0].selector.split(',').map((part) => part.trim())
        );
        for (const face of required) {
            expect(
                printFaces.has(face),
                `print token block does not cover the ${face} face — body-level theme ` +
                    'tokens would shadow the :root print override for every descendant ' +
                    '(the light-theme green-ink bug)'
            ).toBe(true);
        }
    });
});
