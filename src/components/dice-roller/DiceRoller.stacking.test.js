/**
 * Dice-overlay stacking lock — the rolled die must paint ABOVE the rules
 * lane's sticky content chrome and BELOW the navbar/modal/cover/palette
 * bands (bug-dice-stage-below-rules-general-content-zindex, fixed
 * 2026-12-12).
 *
 * The pre-fix `.dice-stage` z-index 999 landed BELOW `.rules-search-wrapper`
 * (z-index 1000, position: sticky) and its search container (1001), so on
 * /rules/general the opaque wrapper content painted over the die and
 * intercepted its `.dice-hit` dismiss hit-box — the die was invisible and
 * undismissable on that one lane (every other lane's content chrome stays
 * under 999). The tray (`.dice-roller`) only won the tie against the
 * wrapper's 1000 by DOM order (DiceRoller mounts after <Routes> in App.jsx)
 * — fragile. Both now sit at 1010: strictly above every content-area chrome
 * value in the repo, strictly below the Bootstrap navbar (1030) and modals
 * (1050+), cover overlays (1100) and the command palette (2000).
 *
 * jsdom never applies stylesheets, so this locks the contract at the source
 * level — the read-the-shipped-artifact pattern of theme.tokens.test.js /
 * printTokens.test.js (theme.tokens.test.js reads RulesSearch.css the same
 * way). It fails against the pre-fix 999 and the moment any of the bands
 * it stacks between moves past a dice value.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/components/dice-roller/ → repo root (three levels up — the
// per-directory depth the DATA_ROOT pitfall warns about).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (...parts) => readFileSync(resolve(ROOT, ...parts), 'utf8');

const diceCss = read('src', 'components', 'dice-roller', 'DiceRoller.css');
const rulesSearchCss = read('src', 'components', 'rules', 'RulesSearch.css');
const coverCss = read('src', 'components', 'common', 'Cover.css');
const paletteCss = read('src', 'components', 'common', 'CommandPalette.css');

// Bootstrap's fixed navbar (`.fixed-top`) z-index — not declared in repo
// CSS; the documented band ceiling every overlay must stay under (same
// constant Cover.css's comment cites). Modals sit above it at 1050+.
const NAVBAR_Z_INDEX = 1030;

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Flat declaration blocks for a selector — theme.tokens.test.js convention:
// the selector must be followed by `{` (so `.dice-stage` never matches
// `.dice-stage-message`), and the first `}` closes the flat block.
const blocksFor = (css, selector) => {
    const pattern = new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`, 'g');
    return [...css.matchAll(pattern)].map((m) => m[1]);
};

// The z-index blocks a selector ships. The @media responsive block
// re-declares geometry only — a second z-index declaration would make the
// flat contract below diverge per breakpoint, so the exactly-one lock lives
// in the tests; parsing itself stays pure so a missing declaration reads as
// NaN and fails the comparisons loudly instead of at collection time.
const zIndexBlocks = (css, selector) =>
    blocksFor(css, selector).filter((block) => /z-index\s*:/.test(block));

const shippedZIndex = (blocks) => Number(blocks[0]?.match(/z-index\s*:\s*(\d+)/)?.[1]);

const DICE = [
    ['.dice-stage', shippedZIndex(zIndexBlocks(diceCss, '.dice-stage'))],
    ['.dice-roller', shippedZIndex(zIndexBlocks(diceCss, '.dice-roller'))]
];
const rulesWrapperZ = shippedZIndex(zIndexBlocks(rulesSearchCss, '.rules-search-wrapper'));
const rulesContainerZ = shippedZIndex(zIndexBlocks(rulesSearchCss, '.rules-search-container'));
const coverZ = shippedZIndex(zIndexBlocks(coverCss, '.cover-overlay'));
const paletteZ = shippedZIndex(zIndexBlocks(paletteCss, '.command-palette-overlay'));

describe('the stacked layers each ship exactly one z-index declaration', () => {
    // Non-vacuity: the parse above reads a real, unambiguous value. A
    // renamed/removed selector or a second per-breakpoint z-index fails
    // here instead of silently comparing NaN.
    it.each([
        ['DiceRoller.css', '.dice-stage', diceCss],
        ['DiceRoller.css', '.dice-roller', diceCss],
        ['RulesSearch.css', '.rules-search-wrapper', rulesSearchCss],
        ['RulesSearch.css', '.rules-search-container', rulesSearchCss],
        ['Cover.css', '.cover-overlay', coverCss],
        ['CommandPalette.css', '.command-palette-overlay', paletteCss]
    ])('%s declares z-index exactly once for %s', (file, selector, css) => {
        expect(zIndexBlocks(css, selector).length).toBe(1);
        expect(Number.isInteger(shippedZIndex(zIndexBlocks(css, selector)))).toBe(true);
    });
});

describe('dice overlay stacks above every content-area chrome layer', () => {
    // The exact broken behavior: the die (999) painted below the rules lane's
    // sticky wrapper (1000) + search container (1001), invisible and
    // undismissable on /rules/general.
    it.each(DICE)('%s (z-index %i) paints above the rules lane sticky wrapper (%i)', (sel, z) => {
        expect(z).toBeGreaterThan(rulesWrapperZ);
    });

    it.each(DICE)('%s (z-index %i) paints above the rules lane search container (%i)', (sel, z) => {
        expect(z).toBeGreaterThan(rulesContainerZ);
    });

    it('the tray no longer ties the wrapper and wins only by DOM order', () => {
        // DiceRoller mounts after <Routes> in App.jsx, so an equal z-index
        // resolved the wrapper tie by paint order — fragile. The tray must
        // beat the wrapper's 1000 outright.
        const trayZ = DICE.find(([sel]) => sel === '.dice-roller')[1];
        expect(trayZ).not.toBe(rulesWrapperZ);
    });
});

describe('dice overlay stays below the navbar/modal/cover/palette bands', () => {
    it.each(DICE)('%s (z-index %i) stays below the fixed navbar (%i) and modals (1050+)', (sel, z) => {
        expect(z).toBeLessThan(NAVBAR_Z_INDEX);
    });

    it.each(DICE)('%s (z-index %i) stays below the cover overlay (%i)', (sel, z) => {
        expect(z).toBeLessThan(coverZ);
    });

    it.each(DICE)('%s (z-index %i) stays below the command palette (%i)', (sel, z) => {
        expect(z).toBeLessThan(paletteZ);
    });
});

describe('the layers the dice stacks between keep their contract', () => {
    // Counter-locks: the fix must NOT have moved the layers underneath (the
    // bug file: do NOT lower `.rules-search-wrapper` — its sticky z-index is
    // load-bearing for the search bar staying above scrolling content). If
    // these drift, the comparisons above measure a stale band and the dice
    // values must be re-audited deliberately.
    it('the rules wrapper keeps its load-bearing sticky z-index 1000', () => {
        expect(rulesWrapperZ).toBe(1000);
        expect(
            blocksFor(rulesSearchCss, '.rules-search-wrapper')[0],
            '.rules-search-wrapper must stay position: sticky (load-bearing)'
        ).toMatch(/position\s*:\s*sticky\s*;/);
    });

    it('the dice stage stays a fixed full-window overlay', () => {
        // The stacking contract only means anything while the stage is a
        // position: fixed overlay over whatever page content is loaded.
        expect(
            blocksFor(diceCss, '.dice-stage')[0],
            '.dice-stage must stay position: fixed (full-window overlay)'
        ).toMatch(/position\s*:\s*fixed\s*;/);
    });
});