/**
 * Spell-level badge contrast lock — WCAG AA text contrast for the four
 * CategoryBadge spell-level tones (cantrip / low / mid / high) rendered on
 * every spell card header. SpellCard is shared by 5e and 2024, so this one
 * lock covers both rule versions.
 *
 * Owner feedback 2026-12-11: "hard to read the text on the badges on spells
 * — needs more contrast with badge color." Two shipped defects, one fix:
 *
 * 1. INK OVERRIDE (the dominant defect): index.css paints
 *    `.card-header > div` span/:not() descendants with `var(--color-header)`
 *    at specificity (0,1,2)/(0,2,2), out-specificing `.category-badge`
 *    (0,1,0). Spell badges are the ONLY badges rendered as direct children
 *    of `.card-header > div`, so their computed ink was #48A948 green —
 *    1.05–1.83:1 on the tier backgrounds (print.css forced #000 ink the
 *    same way). Both rules now exclude `.category-badge`.
 * 2. TOKEN CONTRAST: with the badge's own ink restored, white-on-#28a745
 *    (low) computed 3.13:1 — a hard AA fail — with cantrip (#6c757d,
 *    4.69:1) and high (#dc3545, 4.53:1) passing only at the floor. The
 *    three backgrounds were darkened (#616a72 / #1e7e34 / #c82333) while
 *    keeping their hue identity; mid (#ffc107) already passed via its
 *    dark-ink override and is unchanged. Every tone now clears 4.5:1 with
 *    headroom (5.14–9.46:1).
 *
 * jsdom never applies stylesheets, so this locks the fix at the source
 * level — the read-the-shipped-artifact pattern of theme.tokens.test.js:
 * parse the ACTUAL theme.css token values and CategoryBadge.css ink rules,
 * resolve ink + background per tone, and compute WCAG relative-luminance
 * ratios. It fails against the pre-fix values (low 3.13:1) and the moment
 * any theme face diverges on these tokens. The second describe locks the
 * ink-override exclusion: any card-header rule that paints span-matchable
 * descendants with a color must keep `:not(.category-badge)`.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/styles/ → repo root (one level up; same depth as theme.tokens.test.js).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const themeCss = readFileSync(resolve(ROOT, 'src', 'styles', 'theme.css'), 'utf8');
const badgeCss = readFileSync(
    resolve(ROOT, 'src', 'components', 'common', 'CategoryBadge.css'),
    'utf8'
);
const indexCss = readFileSync(resolve(ROOT, 'src', 'index.css'), 'utf8');
const printCss = readFileSync(resolve(ROOT, 'src', 'styles', 'print.css'), 'utf8');

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Flat declaration blocks for a selector — same convention as
// theme.tokens.test.js: the selector must be followed by `{` (so
// `.category-badge.tone-mid` never matches a `.category-badge` query), and
// the first `}` closes the flat block.
const blocksFor = (css, selector) => {
    const pattern = new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`, 'g');
    return [...css.matchAll(pattern)].map((m) => m[1]);
};

const TOKEN_FACES = {
    'the :root (dark default) block': ':root',
    'the [data-theme="light"] block': '[data-theme="light"]',
    'the body:not([data-theme]) fallback block': 'body:not([data-theme])'
};

const TONES = ['cantrip', 'low', 'mid', 'high'];

// Resolve a theme.css custom property across the three theme faces. The
// spell-level tokens and the badge base ink are theme-invariant by contract
// (the owner-visible contrast must be identical on both faces), so every
// face must define the token and all values must agree — a diverged face
// would ship a different badge contrast on that theme.
const resolveToken = (token) => {
    const values = Object.entries(TOKEN_FACES).map(([face, selector]) => {
        const blocks = blocksFor(themeCss, selector);
        expect(blocks.length, `no ${face} found in theme.css`).toBeGreaterThan(0);
        const match = blocks
            .join('\n')
            .match(new RegExp(`${escapeRegExp(token)}\\s*:\\s*([^;}]+)[;}]`));
        expect(match, `${face} must define ${token}`).toBeTruthy();
        return match[1].trim().toLowerCase();
    });
    expect(
        new Set(values).size,
        `${token} diverges across theme faces (${values.join(' vs ')}) — the ` +
            'badge contrast contract is theme-invariant; keep all three faces in sync'
    ).toBe(1);
    return values[0];
};

// WCAG 2.x relative luminance + contrast ratio (sRGB).
const relativeLuminance = (hex) => {
    const match = hex.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
    expect(match, `not a hex color: ${hex}`).toBeTruthy();
    let body = match[1];
    if (body.length === 3) {
        body = body.split('').map((c) => c + c).join('');
    }
    const channels = [0, 2, 4].map((i) => parseInt(body.slice(i, i + 2), 16));
    const linear = channels.map((c) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

const contrastRatio = (inkHex, bgHex) => {
    const [l1, l2] = [relativeLuminance(inkHex), relativeLuminance(bgHex)].sort(
        (a, b) => b - a
    );
    return (l1 + 0.05) / (l2 + 0.05);
};

// Base ink: .category-badge declares `color` as a var — resolve the token
// theme-invariant like the backgrounds. The `[^-]` guard skips the
// `background-color:` declarations in the same block.
const baseBadgeBlock = blocksFor(badgeCss, '.category-badge')[0] ?? '';
const baseInkMatch = baseBadgeBlock.match(/[^-]color:\s*var\(\s*(--[\w-]+)\s*\)/);

// Resolve one tone's shipped ink + background from CategoryBadge.css +
// theme.css. A tone block may override the ink with a literal hex (tone-mid
// does); otherwise the base var ink applies. The background must consume the
// tone's own --background-color-spell-level-* token — the non-vacuity lock:
// a refactor that renames or drops the token fails here, not silently.
const toneColors = (tone) => {
    const blocks = blocksFor(badgeCss, `.category-badge.tone-${tone}`);
    expect(blocks.length, `no .category-badge.tone-${tone} rule in CategoryBadge.css`).toBeGreaterThan(0);
    const block = blocks.join('\n');
    expect(
        block,
        `tone-${tone} must consume --background-color-spell-level-${tone}`
    ).toMatch(new RegExp(`background-color:\\s*var\\(\\s*--background-color-spell-level-${tone}\\s*\\)`));
    const inkOverride = block.match(/[^-]color:\s*(#[0-9a-fA-F]{3,8})\s*;/);
    return {
        ink: inkOverride ? inkOverride[1].toLowerCase() : resolveToken(baseInkMatch[1]),
        bg: resolveToken(`--background-color-spell-level-${tone}`)
    };
};

describe('spell-level badge contrast (WCAG AA ink-on-background lock)', () => {
    it('resolves the base badge ink through --color-text-inverse (non-vacuity)', () => {
        // The ink contract: if .category-badge stops declaring its color via
        // a token, this fails and the contrast math must be revisited
        // deliberately rather than silently computing against a stale base.
        expect(baseInkMatch, '.category-badge declares no var() color for its ink').toBeTruthy();
        expect(baseInkMatch[1]).toBe('--color-text-inverse');
    });

    it.each(TONES)('tone-%s clears 4.5:1 between its ink and background', (tone) => {
        const { ink, bg } = toneColors(tone);
        const ratio = contrastRatio(ink, bg);
        expect(
            ratio,
            `tone-${tone}: ${ink} ink on ${bg} computes ${ratio.toFixed(2)}:1 — ` +
                'below the WCAG AA 4.5:1 floor (owner contrast feedback, 2026-12-11)'
        ).toBeGreaterThanOrEqual(4.5);
    });

    it('keeps the four background tokens AND the base ink identical across all three theme faces', () => {
        // Explicit sync lock for the three declaration blocks (:root,
        // [data-theme="light"], body:not([data-theme]) media fallback).
        // resolveToken throws via expect the moment any face diverges.
        for (const tone of TONES) {
            resolveToken(`--background-color-spell-level-${tone}`);
        }
        resolveToken('--color-text-inverse');
    });

    it('keeps every tone hue-identifiable (cantrip gray-ish, low green-ish, mid amber-ish, high red-ish)', () => {
        // Semantic guard: darkening for contrast must not collapse the tiers
        // into one hue. Dominant-channel check on the shipped values.
        const rgbOf = (hex) => {
            const n = parseInt(hex.slice(1), 16);
            return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        };
        const [cr, cg, cb] = rgbOf(toneColors('cantrip').bg);
        const spread = Math.max(cr, cg, cb) - Math.min(cr, cg, cb);
        expect(spread, 'cantrip must stay a neutral gray (no dominant channel)').toBeLessThanOrEqual(20);
        const [, lg, lb] = rgbOf(toneColors('low').bg);
        expect(lg, 'low must stay green-ish (green dominant)').toBeGreaterThan(lb);
        const [mr, mg, mb] = rgbOf(toneColors('mid').bg);
        expect(mr, 'mid must stay amber-ish (red ≥ green)').toBeGreaterThanOrEqual(mg);
        expect(mg, 'mid must stay amber-ish (green > blue)').toBeGreaterThan(mb);
        const [hr, hg, hb] = rgbOf(toneColors('high').bg);
        expect(hr, 'high must stay red-ish (red dominant)').toBeGreaterThan(Math.max(hg, hb));
    });
});

describe('card-header ink overrides never re-steal badge ink', () => {
    // index.css and print.css paint `.card-header > div` descendants with a
    // flat color (screen: var(--color-header), print: #000). Spell badges are
    // the only badges rendered as direct children of `.card-header > div`, so
    // an unguarded span/:not() selector there out-specifics .category-badge
    // and overrides the badge's own ink — the pre-fix state computed 1.05–
    // 1.83:1 green-on-color. Every comma-separated selector part that could
    // match a SPAN descendant must carry `:not(.category-badge)`.
    // `[^-]color` skips background-color declarations; a part is span-
    // matchable when it ends in `span`, `*`, or a :not() chain (a plain `i`
    // or class selector cannot match the badge span).
    const couldMatchSpan = (part) => /(\bspan|\*|\))\s*$/.test(part);

    const badgeInkStealers = (css, file) => {
        const offenders = [];
        for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            const selector = m[1].trim();
            if (!selector.includes('.card-header') || !/(^|[^-])color\s*:/.test(m[2])) {
                continue;
            }
            for (const part of selector.split(',')) {
                const p = part.trim().replace(/\s+/g, ' ');
                if (couldMatchSpan(p) && !p.includes(':not(.category-badge)')) {
                    offenders.push(`${file}: ${p}`);
                }
            }
        }
        return offenders;
    };

    it('index.css header-color rules exclude .category-badge', () => {
        const offenders = badgeInkStealers(indexCss, 'index.css');
        expect(
            offenders,
            'card-header rules would override badge ink again — add :not(.category-badge)'
        ).toEqual([]);
    });

    it('print.css header-color rules exclude .category-badge', () => {
        const offenders = badgeInkStealers(printCss, 'print.css');
        expect(
            offenders,
            'print card-header rules would force black badge ink — add :not(.category-badge)'
        ).toEqual([]);
    });
});