/**
 * CSS design-token contract lock — `--border` (rules-general deep-link
 * landing slack) and `--accent`/`--accent-rgb` (RulesSearch accent family,
 * 2026-12-11 owner design decision — campaign-suite primary-green parity),
 * both 2026-12-11.
 *
 * RulesSearch.css declares three borders against `var(--border)`: the sticky
 * bar's bottom edge, the .rules-flow-item boxes, and the .rules-flow-title
 * underline. The token was defined NOWHERE in the repo (neither theme port
 * carries it), so every one of those declarations computed to a zero-width
 * border and the last item's trailing 14px bottom margin collapsed out of
 * the sticky wrapper — the sticky clamp then let the wrapper offset by the
 * escaped-margin slack, so rules-general deep links settled at
 * 61 + barHeight + 14 instead of 61 + barHeight.
 *
 * jsdom never applies stylesheets, so a token definition has no
 * computed-style seam — this locks the fix at the source level, mirroring
 * the read-the-shipped-artifact pattern of utils/theme.test.js (which
 * executes the shipped index.html boot script).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/styles/ → repo root (one level up; the utils/ tests use two).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const themeCss = readFileSync(resolve(ROOT, 'src', 'styles', 'theme.css'), 'utf8');
const rulesSearchCss = readFileSync(
    resolve(ROOT, 'src', 'components', 'rules', 'RulesSearch.css'),
    'utf8'
);

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Flat declaration blocks for a selector — the token blocks in theme.css
// are flat (no nested braces), so the first `}` closes the block. The
// selector must be followed by `{`, so prose mentions in comments (the
// file header names these selectors) never match.
const blocksFor = (css, selector) => {
    const pattern = new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`, 'g');
    return [...css.matchAll(pattern)].map((m) => m[1]);
};

const definesToken = (block, token) =>
    new RegExp(`${escapeRegExp(token)}\\s*:`).test(block);

describe('--border token (rules-general deep-link landing slack lock)', () => {
    it('is defined in a :root block of theme.css', () => {
        // :root is the unconditional face — defining the token only inside
        // [data-theme="light"] or the media-query fallback would leave the
        // dark default (and the no-JS fallback) with zero-width borders.
        const rootBlocks = blocksFor(themeCss, ':root');
        expect(rootBlocks.length, 'no :root block found in theme.css').toBeGreaterThan(0);
        expect(
            rootBlocks.some((block) => definesToken(block, '--border')),
            '--border is not defined in any :root block of theme.css'
        ).toBe(true);
    });

    it('re-declares the alias on every theme face that defines --border-color', () => {
        // A custom property computes at the element where it is declared:
        // the :root copy resolves against html's --border-color, and the
        // light-face overrides live on body — so each face that defines
        // --border-color must re-declare the alias or the border stays on
        // the dark-face color there (the light-theme regression, hit while
        // verifying the fix live).
        const faceAlias = /--border\s*:\s*var\(\s*--border-color\s*\)/;
        const faces = {
            'the :root (dark default) block': blocksFor(themeCss, ':root'),
            'the [data-theme="light"] block': blocksFor(themeCss, '[data-theme="light"]'),
            'the body:not([data-theme]) fallback block': blocksFor(themeCss, 'body:not([data-theme])')
        };
        for (const [face, blocks] of Object.entries(faces)) {
            expect(blocks.length, `no ${face} found in theme.css`).toBeGreaterThan(0);
            const combined = blocks.join('\n');
            expect(definesToken(combined, '--border-color'), `${face} must define --border-color`).toBe(true);
            expect(faceAlias.test(combined), `${face} must re-declare the --border alias`).toBe(true);
        }
    });

    it('is still consumed by RulesSearch.css, where the item border blocks the margin escape', () => {
        // The lock cannot go vacuous: the lane's CSS must keep referencing
        // the token. If a future refactor drops the var(--border) consumers,
        // this fails and the contract must be revisited deliberately.
        expect(rulesSearchCss).toMatch(/var\(\s*--border\s*\)/);
        // The mechanism itself: .rules-flow-item must keep a border
        // declaration — its border-bottom is what stops the last item's
        // trailing bottom margin from collapsing out of the sticky wrapper.
        const itemBlocks = blocksFor(rulesSearchCss, '.rules-flow-item');
        expect(itemBlocks.length, '.rules-flow-item rule not found in RulesSearch.css').toBeGreaterThan(0);
        expect(
            itemBlocks.some((block) => /border\s*:/.test(block)),
            '.rules-flow-item declares no border — the margin-collapse slack would return'
        ).toBe(true);
    });
});

describe('--accent / --accent-rgb tokens (RulesSearch accent-family lock)', () => {
    // RulesSearch.css consumes --accent (search-input focus/hover
    // border-color, .rules-flow-item:hover border, .has-matches 4px
    // left-border, .highlighted-rule border) and --accent-rgb (the
    // rgba() glow/background variants). Both were defined NOWHERE in the
    // repo, so every consumer fell back silently (border-color →
    // currentColor, box-shadows/backgrounds → none). Owner decision: alias
    // onto campaign-suite's shared accent-class token --color-primary with
    // a literal 76, 175, 80 triplet.

    it('--accent is defined in a :root block of theme.css', () => {
        const rootBlocks = blocksFor(themeCss, ':root');
        expect(rootBlocks.length, 'no :root block found in theme.css').toBeGreaterThan(0);
        expect(
            rootBlocks.some((block) => definesToken(block, '--accent')),
            '--accent is not defined in any :root block of theme.css'
        ).toBe(true);
    });

    it('--accent-rgb is defined as the bare 76, 175, 80 triplet (#4CAF50)', () => {
        // Bare triplet (no rgb() wrapper): var() cannot decompose a hex into
        // components, and consumers write rgba(var(--accent-rgb), α) — a
        // wrapped value would make every consumer's rgba() invalid.
        const rootBlocks = blocksFor(themeCss, ':root').join('\n');
        const match = rootBlocks.match(/--accent-rgb\s*:\s*([^;}]+)[;}]/);
        expect(match, '--accent-rgb is not defined in any :root block of theme.css').toBeTruthy();
        const value = match[1].trim().replace(/\s+/g, ' ');
        expect(value, '--accent-rgb must be a bare "n, n, n" triplet, not wrapped').toMatch(/^\d+, \d+, \d+$/);
        expect(value, '--accent-rgb must be #4CAF50 as a bare triplet').toBe('76, 175, 80');
    });

    it('--color-primary resolves to the SAME value on all three theme faces', () => {
        // The single :root declaration of --accent is safe ONLY because
        // --color-primary never diverges across faces — unlike --border-color,
        // which diverged and forced per-face alias re-declaration (the alias
        // pitfall in docs/test-setup-playbook.md). This lock fails the moment
        // a face diverges, forcing the per-face treatment deliberately.
        const faces = {
            'the :root (dark default) block': blocksFor(themeCss, ':root'),
            'the [data-theme="light"] block': blocksFor(themeCss, '[data-theme="light"]'),
            'the body:not([data-theme]) fallback block': blocksFor(themeCss, 'body:not([data-theme])')
        };
        const values = Object.entries(faces).map(([face, blocks]) => {
            expect(blocks.length, `no ${face} found in theme.css`).toBeGreaterThan(0);
            const match = blocks.join('\n').match(/--color-primary\s*:\s*([^;}]+)[;}]/);
            expect(match, `${face} must define --color-primary`).toBeTruthy();
            return match[1].trim().toLowerCase();
        });
        expect(
            new Set(values).size,
            `--color-primary diverges across theme faces (${values.join(' vs ')}) — ` +
                '--accent needs per-face re-declaration (see the alias pitfall in ' +
                'docs/test-setup-playbook.md)'
        ).toBe(1);
        expect(values[0], '--color-primary must stay #4CAF50 (the triplet --accent-rgb mirrors)').toBe('#4caf50');
    });

    it('is still consumed by RulesSearch.css (non-vacuity)', () => {
        // The lock cannot go vacuous: the lane's CSS must keep referencing
        // both tokens. Note var\(--accent\s*\) does NOT match var(--accent-rgb)
        // and vice versa — each consumer form is asserted separately.
        expect(rulesSearchCss).toMatch(/var\(\s*--accent\s*\)/);
        expect(rulesSearchCss).toMatch(/var\(\s*--accent-rgb\s*\)/);
    });
});