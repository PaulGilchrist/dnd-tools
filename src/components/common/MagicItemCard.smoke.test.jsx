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

    it('reads the real file', () => {
        expect(items.length).toBeGreaterThan(400);
    });

    const offenders = [];
    items.forEach((raw) => {
        const found = BAD_TOKENS.filter((token) => renderItem(raw).includes(token));
        if (found.length > 0) offenders.push(`${raw.name}: ${found.join(', ')}`);
    });

    it(`no item renders a bad token (${offenders.length} offenders)`, () => {
        expect(offenders).toEqual([]);
    });

    it('renders a table for every item that has table_effects', () => {
        const withTables = items.filter((item) => Array.isArray(item.table_effects)
            && item.table_effects.length > 0);
        expect(withTables.length).toBeGreaterThan(10);

        withTables.forEach((raw) => {
            expect(renderItem(raw), raw.name).toContain('<table');
        });
    });

    it('never prints a phantom weight capacity', () => {
        // Excluded deliberately: the units are undocumented (README Q3).
        items.filter((item) => item.weight_capacity !== undefined && item.weight_capacity !== null)
            .forEach((raw) => {
                expect(renderItem(raw), raw.name).not.toContain('Weight Capacity');
            });
    });
});