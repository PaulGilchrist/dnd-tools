// @maintained-by-ai 2026-12-12
/**
 * `.abilities` mobile-overflow lock — the fixed-width stat-block defect
 * (bug-mobile-abilities-grid-fixed-width-overflow, run 46).
 *
 * `.abilities` (the monster stat-block ability grid; MonsterAbilityScores.jsx
 * is its sole class consumer, shared by BOTH rule versions via MonsterCard)
 * declared a hardcoded `width: 370px`. Inside the `width: 100%` `.card` that
 * fixed width defeated the six `1fr` tracks: at a 375px phone viewport the
 * grid rendered at x=26 → right edge 396, clipping the CHA column and panning
 * the WHOLE document horizontally (docScrollWidth 396 > 375).
 *
 * The fix: bound the grid with `max-width: 370px` (the same fluid-bound
 * pattern as `.filter-form`/`form` in App.css) so it keeps its 370px width
 * wherever the card content box is wider (desktop unchanged) and shrinks to
 * the card's content box on narrow viewports.
 *
 * jsdom never applies stylesheets (no computed-layout seam), so this locks
 * the fix at the source level — the printFieldInfoTable.test.js precedent.
 * Each expect below guards one side of the fluid-grid contract: the rule
 * exists exactly once (moved/split rules fail loudly, not vacuously), no
 * fixed width returns, a max-width bound keeps it shrinkable, and the grid
 * display + six 1fr tracks keep the bound meaningful.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/ → repo root (one level up, as in the precedent tests).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const appCss = readFileSync(resolve(ROOT, 'src', 'App.css'), 'utf8');
const monsterAbilityScores = readFileSync(
    resolve(ROOT, 'src', 'components', 'common', 'MonsterAbilityScores.jsx'),
    'utf8'
);

// Strip CSS comments so prose mentioning the rule never matches.
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// Flat declaration blocks, printFieldInfoTable.test.js convention: a
// selector part followed by `{`, closed by the first `}`.
const blocksFor = (css, predicate) => {
    const out = [];
    for (const m of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selector = m[1].replace(/\s+/g, ' ').trim();
        if (predicate(selector, m[2])) out.push({ selector, decls: m[2] });
    }
    return out;
};

const abilityBlocks = blocksFor(appCss, (sel) => sel === '.abilities');

// A FIXED width declaration — `width:` not preceded by `-` (so max-width/
// min-width bounds do NOT match). This is the exact defect the lock exists
// for: any fixed pixel width on the grid overflows a narrower card.
const FIXED_WIDTH = /(?<![-\w])width\s*:/;

describe('.abilities grid stays fluid inside the card (mobile-overflow lock)', () => {
    it('App.css declares the .abilities rule exactly once, as a fluid bounded grid', () => {
        expect(
            abilityBlocks.length,
            'expected exactly one .abilities rule in App.css — revisit this ' +
                'lock if the rule was moved or split'
        ).toBe(1);

        const { decls } = abilityBlocks[0];

        expect(
            FIXED_WIDTH.test(decls),
            '.abilities must NOT declare a fixed `width` — the hardcoded ' +
                'width: 370px defeated the 1fr tracks inside the width: 100% ' +
                'card and clipped the CHA column with document-level ' +
                'horizontal pan at phone widths (run 46)'
        ).toBe(false);

        expect(
            decls,
            '.abilities must bound itself with `max-width` (the .filter-form/' +
                'form fluid pattern) so it shrinks to the card content box on ' +
                'narrow viewports while keeping its desktop width'
        ).toMatch(/max-width\s*:\s*\d+(\.\d+)?(px|rem|em|%)\s*;/);

        expect(
            decls,
            '.abilities must remain a grid — the six-track responsive layout ' +
                'and the fluid bound only mean something on a grid container'
        ).toMatch(/display\s*:\s*grid\s*;/);

        expect(
            decls,
            '.abilities must keep six 1fr grid tracks — one per ability; fixed ' +
                'or fewer tracks would defeat the max-width bound and overflow ' +
                'the card again'
        ).toMatch(/grid-template-columns\s*:\s*1fr 1fr 1fr 1fr 1fr 1fr\s*;/);
    });

    it('MonsterAbilityScores.jsx still renders the abilities class (non-vacuity)', () => {
        expect(
            monsterAbilityScores,
            'MonsterAbilityScores.jsx is the sole .abilities consumer — the ' +
                'App.css rule would match nothing (vacuous lock) if the class ' +
                'were renamed; revisit both sides together'
        ).toContain('className="abilities"');
    });
});