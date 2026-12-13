// @maintained-by-ai 2026-12-12
/**
 * A whole-file smoke test: every one of the 415 magic items is normalised and rendered, and the
 * output is checked for the tokens that mean a renderer read a field that is not there.
 *
 * This is the check that found the two bugs unit tests missed — `spell_casting.spells` being a list
 * of strings on three items, and `saving_throws[].effect_on_fail` being absent on Scroll of
 * Protection. Per-field unit tests cannot find those, because they only ever pass well-formed input.
 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import MagicItemCard from './MagicItemCard';
import MagicItemSections from './MagicItemSections';
import { normalizeMagicItem } from '../adapters/magicItemAdapters';

const BAD_TOKENS = ['[object Object]', 'undefined', 'NaN', '+Dexterity modifier'];

/**
 * Render one item exactly the way MagicItems.jsx does. `sectionRenderers` must be passed: without
 * it the card skips ChargeSystem / SavingThrows / Bonuses / Sentience entirely and the sweep would
 * silently check almost nothing.
 */
const renderItem = (raw) => renderToStaticMarkup(
    <MagicItemCard
        magicItem={normalizeMagicItem(raw)}
        expand
        onExpand={() => {}}
        onBookmarkChange={() => {}}
        sectionRenderers={MagicItemSections}
    />
);

const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'public', 'data');

const readItems = () => JSON.parse(readFileSync(resolve(DATA_ROOT, 'magic-items.json'), 'utf8'));

describe('magic-items.json renders cleanly end to end', () => {
    const items = readItems();
    // Render each item exactly once; every check below scans this shared markup.
    const rendered = items.map((raw) => ({ raw, html: renderItem(raw) }));

    it('renders every real item without leaking missing-field tokens', () => {
        // Non-vacuity: the sweep only means something if the real data file was loaded.
        expect(items.length).toBeGreaterThan(400);

        const offenders = rendered
            .map(({ raw, html }) => ({ raw, found: BAD_TOKENS.filter((token) => html.includes(token)) }))
            .filter(({ found }) => found.length > 0)
            .map(({ raw, found }) => `${raw.name}: ${found.join(', ')}`);
        expect(offenders).toEqual([]);
    });

    it('renders a table for every item that has table_effects', () => {
        const withTables = rendered.filter(({ raw }) => Array.isArray(raw.table_effects)
            && raw.table_effects.length > 0);
        expect(withTables.length).toBeGreaterThan(10);

        withTables.forEach(({ raw, html }) => {
            expect(html, raw.name).toContain('<table');
        });
    });

    it('never prints a phantom weight capacity', () => {
        // Excluded deliberately: the units are undocumented (README Q3); the contract is pinned
        // in MagicItemTraits.jsx.
        const withCapacity = rendered.filter(({ raw }) => raw.weight_capacity !== undefined
            && raw.weight_capacity !== null);
        expect(withCapacity.length).toBeGreaterThan(0);

        withCapacity.forEach(({ raw, html }) => {
            expect(html, raw.name).not.toContain('Weight Capacity');
        });
    });
});