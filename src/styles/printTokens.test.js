/**
 * Print-token face-coverage lock — the light-theme print-ink bug
 * (bug-light-theme-print-ink-shadowed, fixed 2026-12-11).
 *
 * theme.css declares the light face's tokens on BODY ([data-theme="light"],
 * set on document.body by ThemeContext) and the no-JS fallback on
 * body:not([data-theme]). Custom properties resolve at the element where
 * they are DECLARED, so a body-level token declaration shadows an
 * html-level (:root) one for every descendant — print.css's `:root`
 * @media-print override never reached body's --color-header, and all
 * <b> stat-block labels, h3–h6 headings and card-header chrome printed
 * light-green rgb(123,200,123) on white (2.02:1) under the light theme,
 * while the dark theme (no body-level declaration) correctly inherited
 * the print black from :root.
 *
 * The fix re-declares the print token block on all three faces:
 * `:root, [data-theme], body:not([data-theme])`. `[data-theme]` (0,1,0)
 * TIES the light-face block and wins on import order (main.jsx loads
 * theme.css → index.css → print.css, last); `body:not([data-theme])`
 * (0,1,1) ties the fallback face likewise. A bare `body` selector would
 * lose on specificity regardless of order.
 *
 * jsdom never applies stylesheets (no media-emulation seam), so this
 * locks the fix at the source level — the read-the-shipped-artifact
 * pattern of theme.tokens.test.js / spellBadgeContrast.test.js. It fails
 * against the pre-fix `:root`-only block and the moment a future theme
 * face reintroduces body-level tokens without print coverage.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/styles/ → repo root (one level up; same depth as theme.tokens.test.js).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const themeCss = readFileSync(resolve(ROOT, 'src', 'styles', 'theme.css'), 'utf8');
const printCss = readFileSync(resolve(ROOT, 'src', 'styles', 'print.css'), 'utf8');

// Strip CSS comments so prose mentioning selectors never matches — the
// header comments in both files name these very selectors.
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// Flat declaration blocks, spellBadgeContrast.test.js convention: a
// selector part followed by `{`, closed by the first `}` (the token blocks
// are flat — no nested braces inside the declaration list).
const blocksFor = (css, predicate) => {
    const out = [];
    for (const m of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selector = m[1].replace(/\s+/g, ' ').trim();
        if (predicate(selector, m[2], m.index)) out.push({ selector, decls: m[2], index: m.index });
    }
    return out;
};

const FACES = {
    root: ':root',
    themeFace: '[data-theme]',
    noJsFallback: 'body:not([data-theme])'
};

const faceSet = (selector) =>
    new Set(selector.split(',').map((part) => part.trim()));

// The print token block: the (single) rule whose declarations map
// --color-header to print ink.
const printTokenBlocks = blocksFor(printCss, (_sel, decls) =>
    /--color-header\s*:/.test(decls)
);

describe('print token block covers every theme face (light-theme print-ink lock)', () => {
    it('print.css declares exactly one --color-header token block, inside @media print', () => {
        expect(
            printTokenBlocks.length,
            'print.css must declare --color-header in exactly one token block'
        ).toBe(1);
        expect(
            printTokenBlocks[0].index,
            'the print token block must sit inside @media print'
        ).toBeGreaterThan(stripComments(printCss).indexOf('@media print'));
    });

    it('the token block re-declares on all three faces: :root, [data-theme], body:not([data-theme])', () => {
        // :root keeps the html-level coverage (dark default + root level);
        // [data-theme] reaches BODY on the dark/light faces (ties the
        // theme.css face blocks and wins on import order — print.css is
        // imported last in main.jsx); body:not([data-theme]) reaches BODY
        // on the no-JS fallback face. A bare `body` part must NOT be the
        // coverage: (0,0,1) loses to theme.css's (0,1,0) light-face block.
        const faces = faceSet(printTokenBlocks[0].selector);
        for (const [face, selector] of Object.entries(FACES)) {
            expect(
                faces.has(selector),
                `print token block does not cover the ${face} face (${selector}) — ` +
                    'body-level theme tokens would shadow the :root print override ' +
                    'for every descendant (the light-theme green-ink bug)'
            ).toBe(true);
        }
    });

    it('theme.css declares --color-header on BODY faces that the print block must cover', () => {
        // Non-vacuity + conditional-coverage lock: every theme.css face
        // that declares --color-header on a BODY-level selector creates the
        // shadowing scenario, so the print block must carry the matching
        // coverage face. Today that is [data-theme="light"] and the
        // body:not([data-theme]) fallback; if a future face appears under
        // another body-level selector, this fails deliberately.
        const bodyLevelFaces = [
            { selector: '[data-theme="light"]', coverage: FACES.themeFace },
            { selector: 'body:not([data-theme])', coverage: FACES.noJsFallback }
        ];
        const faces = faceSet(printTokenBlocks[0].selector);
        for (const { selector, coverage } of bodyLevelFaces) {
            const themeBlocks = blocksFor(themeCss, (sel) => sel === selector);
            expect(
                themeBlocks.length,
                `expected a ${selector} block in theme.css — revisit this lock if it moved`
            ).toBe(1);
            const declaresHeader = /--color-header\s*:/.test(themeBlocks[0].decls);
            if (declaresHeader) {
                expect(
                    faces.has(coverage),
                    `theme.css ${selector} declares --color-header on BODY but the print ` +
                        `token block does not cover ${coverage} — light-theme print ink would ` +
                        'be shadowed again'
                ).toBe(true);
            }
        }
    });

    it('keeps the print-ink values (non-vacuity: the block still maps tokens to black/white)', () => {
        // The lock must not go vacuous by gutting the token block: the
        // print contract's key tokens stay black ink on white surfaces,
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
});