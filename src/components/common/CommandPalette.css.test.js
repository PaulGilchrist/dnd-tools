// @maintained-by-ai 2026-12-13
/**
 * Command palette input overhang lock — the 2026-12-13 owner-reported defect.
 *
 * The palette input carries Bootstrap's `.form-control`, which sets
 * `width: 100%`. Combined with the component's `margin: 10px`, the percentage
 * resolved to the flex-column container's FULL content width and the margins
 * pushed the input's box past the modal's right border — a ~9px overhang at
 * every viewport width (measured live: 1280×720 and 375×667).
 *
 * The fix: CommandPalette.css declares `width: auto` under the DESCENDANT
 * selector `.command-palette .command-palette-input`, restoring the flex
 * cross-axis stretch (input fills the container width minus its own margins).
 * The descendant form is deliberate: it outscores `.form-control`'s
 * `width: 100%` on specificity (0,2,0) over (0,1,0) regardless of stylesheet
 * import order — a bare `.command-palette-input` selector would only tie and
 * depend on cascade order.
 *
 * jsdom has NO layout engine, so the geometry itself cannot be asserted here
 * (live-browser rect measurement is the definitive proof). This locks the fix
 * at the source level — the printFieldInfoTable.test.js precedent. It fails
 * when: the rule is removed or weakened to a tie, `width: auto` or the 10px
 * margin is dropped (removing the margin would "fix" the overhang by losing
 * the inset), a bare `.command-palette-input` width rule reappears, or the
 * component drops either class (the selector would match nothing — vacuous).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/components/common/ → repo root (three levels up).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const paletteCss = readFileSync(
    resolve(ROOT, 'src', 'components', 'common', 'CommandPalette.css'),
    'utf8'
);
const paletteJsx = readFileSync(
    resolve(ROOT, 'src', 'components', 'common', 'CommandPalette.jsx'),
    'utf8'
);

// Strip CSS comments so prose naming the selector never matches — the
// rationale comment in CommandPalette.css names this very rule.
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// Flat declaration blocks, printFieldInfoTable.test.js convention: a selector
// part followed by `{`, closed by the first `}`.
const blocksFor = (css, predicate) => {
    const out = [];
    for (const m of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selector = m[1].replace(/\s+/g, ' ').trim();
        if (predicate(selector, m[2])) out.push({ selector, decls: m[2] });
    }
    return out;
};

// The exact scoped selector: container class + input class. Must stay in the
// descendant form — a bare `.command-palette-input` ties with Bootstrap's
// `.form-control` and would leave the cascade to import order.
const INPUT_SELECTOR = '.command-palette .command-palette-input';

const inputBlocks = blocksFor(paletteCss, (sel) => sel === INPUT_SELECTOR);
const bareInputWidthBlocks = blocksFor(
    paletteCss,
    (sel, decls) => sel === '.command-palette-input' && /width\s*:/.test(decls)
);

// The markup side of the non-vacuity check: the classes the selector needs.
const inputTags = paletteJsx.match(/className="[^"]*command-palette-input[^"]*"/g) || [];

describe('CommandPalette input overhang lock (form-control width vs margin)', () => {
    it('CommandPalette.css declares the scoped width:auto rule with the 10px margin preserved', () => {
        expect(
            inputBlocks.length,
            `CommandPalette.css must declare "${INPUT_SELECTOR} { margin: 10px; width: auto; }" — ` +
                'without width:auto the Bootstrap .form-control width:100% plus the 10px margins ' +
                'overhang the modal border by ~9px at every viewport width (2026-12-13 defect)'
        ).toBe(1);
        expect(inputBlocks[0].decls).toMatch(/width\s*:\s*auto\s*;/);
        expect(
            inputBlocks[0].decls,
            'the 10px margin must stay — dropping it would remove the overhang by losing the ' +
                'visual inset from the modal edges'
        ).toMatch(/margin\s*:\s*10px\s*;/);
    });

    it('no bare .command-palette-input rule re-introduces a width (cascade tie with .form-control)', () => {
        expect(
            bareInputWidthBlocks,
            'a bare ".command-palette-input { width: ... }" rule ties with Bootstrap .form-control ' +
                'and leaves the overhang fix to stylesheet import order — keep the fix on the ' +
                `descendant selector "${INPUT_SELECTOR}"`
        ).toEqual([]);
    });

    it('CommandPalette.jsx carries both selector classes, with form-control on the input (non-vacuity)', () => {
        expect(
            paletteJsx,
            'expected the .command-palette container class in CommandPalette.jsx — revisit this ' +
                'lock if the component shape changed'
        ).toContain('className="command-palette"');
        expect(
            inputTags,
            'expected an element carrying the command-palette-input class — the CSS selector ' +
                'would match nothing (vacuous lock) without it'
        ).toHaveLength(1);
        expect(
            inputTags[0],
            'the palette input must keep the form-control class — that collision with ' +
                '.form-control { width: 100% } is the entire premise of this lock'
        ).toContain('form-control');
    });
});