// @maintained-by-ai 2026-12-13
/**
 * TableInfo key-column print lock — the wild-magic-surge hyphen-split defect
 * (2026-12-12 run 39 handout item).
 *
 * Under print emulation the narrower print columns let Chromium break range
 * strings after their hyphens: most wild-magic-surge rows printed "01-" / "04"
 * instead of "01-04" (only some same-length ranges like "09-12" survived by
 * subpixel luck), on the column where the range IS the row key of the handout
 * table. TableInfo is shared (wild-magic-surge lane, the 2024 sorcerer nested
 * surge table, magic-item roll tables), so the fix is one scoped rule rather
 * than per-consumer patches.
 *
 * The fix: print.css declares `white-space: nowrap` for the FIRST column of
 * every TableInfo table (`body .field-info-table td:first-child` inside
 * @media print), and FieldInfoVariants.jsx carries the `field-info-table`
 * component class on both of its <table> shapes so the selector matches.
 * Screen rendering is untouched — the rule lives only in @media print.
 *
 * jsdom never applies stylesheets (no computed print-layout seam), so this
 * locks the fix at the source level — the printTokens.test.js precedent. It
 * fails when the print rule is removed OR moved out of @media print (leaking
 * to screen), AND when the component drops the class (the selector would then
 * match nothing — a vacuous lock).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/styles/ → repo root (one level up; same depth as printTokens.test.js).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const printCss = readFileSync(resolve(ROOT, 'src', 'styles', 'print.css'), 'utf8');
const fieldInfoVariants = readFileSync(
    resolve(ROOT, 'src', 'components', 'common', 'FieldInfoVariants.jsx'),
    'utf8'
);

// Strip CSS comments so prose mentioning the selector never matches — the
// rationale comment in print.css names this very rule.
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// Flat declaration blocks, printTokens.test.js convention: a selector part
// followed by `{`, closed by the first `}`.
const blocksFor = (css, predicate) => {
    const out = [];
    for (const m of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selector = m[1].replace(/\s+/g, ' ').trim();
        if (predicate(selector, m[2], m.index)) out.push({ selector, decls: m[2], index: m.index });
    }
    return out;
};

// True when `index` sits inside the `@media print { ... }` block, by brace
// matching from the media opener — an index-after-the-opener check alone
// would pass a rule moved to top level after the block closes (leaking to
// screen). print.css has exactly one @media print block; brace matching
// locates its real close.
const insideMediaPrint = (css, index) => {
    const stripped = stripComments(css);
    const open = stripped.indexOf('@media print');
    if (open === -1) return false;
    let depth = 0;
    for (let i = stripped.indexOf('{', open); i < stripped.length; i++) {
        if (stripped[i] === '{') depth++;
        else if (stripped[i] === '}' && --depth === 0) return index > open && index < i;
    }
    return false; // unbalanced media block — treat as not contained
};

// The exact scoped selector: component class + first column, body-prefixed
// per print.css's specificity convention. Must not be broadened to a bare
// `td:first-child` (every Bootstrap table in the app would follow).
const KEY_COLUMN_SELECTOR = 'body .field-info-table td:first-child';

const keyColumnBlocks = blocksFor(printCss, (sel, decls) =>
    sel === KEY_COLUMN_SELECTOR && /white-space\s*:\s*nowrap\s*;/.test(decls)
);

// Every <table> opening tag the component renders (both TableInfo shapes).
const tableTags = fieldInfoVariants.match(/<table\b[^>]*>/g) || [];

describe('TableInfo key column stays unbroken in print (hyphen-split lock)', () => {
    it('print.css declares the scoped nowrap rule for the first column, inside @media print', () => {
        expect(
            keyColumnBlocks.length,
            `print.css must declare "${KEY_COLUMN_SELECTOR} { white-space: nowrap; }" — ` +
                'without it Chromium breaks range strings after their hyphens in the ' +
                'narrower print columns ("01-" / "04" instead of "01-04" on the ' +
                'wild-magic-surge handout, run 39)'
        ).toBe(1);
        expect(
            insideMediaPrint(printCss, keyColumnBlocks[0].index),
            'the key-column nowrap rule must sit inside @media print — screen columns ' +
                'are wide enough that ranges never wrap there, and screen rendering ' +
                'must stay unchanged'
        ).toBe(true);
    });

    it('FieldInfoVariants.jsx carries field-info-table on every table it renders (selector non-vacuity)', () => {
        expect(
            tableTags.length,
            'expected the TableInfo <table> shapes (keyed map + row array) to still be ' +
                'found in the source — revisit this lock if the shapes changed'
        ).toBeGreaterThan(0);
        for (const tag of tableTags) {
            expect(
                tag,
                `TableInfo renders <table> without the field-info-table class (${tag}) — ` +
                    `the print.css "${KEY_COLUMN_SELECTOR}" rule would match nothing and ` +
                    'the key column would hyphen-split in print again'
            ).toContain('field-info-table');
        }
    });
});