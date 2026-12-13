// @maintained-by-ai 2026-12-13
/**
 * CSS design-token contract lock — `--border` (rules-general deep-link
 * landing slack) and `--accent`/`--accent-rgb` (RulesSearch accent family,
 * 2026-12-11 owner design decision — campaign-suite primary-green parity).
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

// The three theme faces of theme.css, in cascade order.
const FACES = [
    ['the :root (dark default) block', ':root'],
    ['the [data-theme="light"] block', '[data-theme="light"]'],
    ['the body:not([data-theme]) fallback block', 'body:not([data-theme])']
];

// Combined declaration text of one face, asserting the face exists.
const faceText = (selector) => {
    const blocks = blocksFor(themeCss, selector);
    expect(blocks.length, `no ${selector} block found in theme.css`).toBeGreaterThan(0);
    return blocks.join('\n');
};

describe('--border token (rules-general deep-link landing slack lock)', () => {
    it('is re-declared as an alias of --border-color on every theme face', () => {
        // A custom property computes at the element where it is declared:
        // the :root copy resolves against html's --border-color, and the
        // light-face overrides live on body — so each face that defines
        // --border-color must re-declare the alias or the border stays on
        // the dark-face color there (the light-theme regression, hit while
        // verifying the fix live). :root is the unconditional face — a
        // token defined only on the light faces would leave the dark
        // default (and the no-JS fallback) with zero-width borders.
        const alias = /--border\s*:\s*var\(\s*--border-color\s*\)/;
        for (const [face, selector] of FACES) {
            const text = faceText(selector);
            expect(alias.test(text), `${face} must re-declare --border: var(--border-color)`).toBe(true);
            expect(
                /--border-color\s*:/.test(text),
                `${face} must define --border-color (the alias's target)`
            ).toBe(true);
        }
    });
});

describe('--accent / --accent-rgb tokens (RulesSearch accent-family lock)', () => {
    // RulesSearch.css consumes --accent (search-input focus
    // border-color, .rules-flow-item:hover border, .highlighted-rule
    // border) and --accent-rgb (the rgba() glow/background variants).
    // Both were defined NOWHERE in the repo, so every consumer fell back
    // silently (border-color → currentColor, box-shadows/backgrounds →
    // none). Owner decision: alias onto campaign-suite's shared accent-class
    // token --color-primary with a literal 76, 175, 80 triplet.

    it('--accent aliases --color-primary, which is #4CAF50 on all three faces', () => {
        // The single :root declaration of --accent is safe ONLY because
        // --color-primary never diverges across faces — unlike --border-color,
        // which diverged and forced per-face alias re-declaration (the alias
        // pitfall in docs/test-setup-playbook.md). Locking both halves —
        // the alias itself and the face-equality premise — fails the moment
        // either breaks, forcing the per-face treatment deliberately.
        expect(
            /--accent\s*:\s*var\(\s*--color-primary\s*\)/.test(faceText(':root')),
            '--accent must alias --color-primary in a :root block of theme.css'
        ).toBe(true);

        const values = FACES.map(([face, selector]) => {
            const match = faceText(selector).match(/--color-primary\s*:\s*([^;}]+)[;}]/);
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

    it('--accent-rgb is the bare triplet 76, 175, 80 (#4CAF50)', () => {
        // Bare triplet (no rgb() wrapper): var() cannot decompose a hex into
        // components, and consumers write rgba(var(--accent-rgb), α) — a
        // wrapped value would make every consumer's rgba() invalid.
        const match = faceText(':root').match(/--accent-rgb\s*:\s*([^;}]+)[;}]/);
        expect(match, '--accent-rgb is not defined in any :root block of theme.css').toBeTruthy();
        expect(
            match[1].trim().replace(/\s+/g, ' '),
            '--accent-rgb must be the bare triplet "76, 175, 80" — unwrapped and the same green as --color-primary'
        ).toBe('76, 175, 80');
    });
});

describe('non-vacuity lock (the tokens above must keep their consumers)', () => {
    it('RulesSearch.css still references every locked token and keeps the .rules-flow-item border', () => {
        // These locks cannot go vacuous: the lane's CSS must keep
        // referencing the tokens. If a future refactor drops the consumers,
        // this fails and the contract must be revisited deliberately.
        // Note var\(--accent\s*\) does NOT match var(--accent-rgb) and vice
        // versa — each consumer form is asserted separately.
        expect(rulesSearchCss, 'RulesSearch.css no longer consumes var(--border)').toMatch(/var\(\s*--border\s*\)/);
        expect(rulesSearchCss, 'RulesSearch.css no longer consumes var(--accent)').toMatch(/var\(\s*--accent\s*\)/);
        expect(rulesSearchCss, 'RulesSearch.css no longer consumes var(--accent-rgb)').toMatch(/var\(\s*--accent-rgb\s*\)/);
        // The mechanism itself: .rules-flow-item must keep a border
        // shorthand — its border-bottom is what stops the last item's
        // trailing bottom margin from collapsing out of the sticky wrapper.
        const itemBlocks = blocksFor(rulesSearchCss, '.rules-flow-item');
        expect(itemBlocks.length, '.rules-flow-item rule not found in RulesSearch.css').toBeGreaterThan(0);
        expect(
            itemBlocks.some((block) => /border\s*:/.test(block)),
            '.rules-flow-item declares no border — the margin-collapse slack would return'
        ).toBe(true);
    });
});