// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import SpellCasting from './MagicItemSpellcasting';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

const stripHtml = (html) => html.replace(/<[^>]*>/g, '');
const textOf = (container) => stripHtml(container.innerHTML);

describe('MagicItemSpellcasting', () => {
    const renderWith = (spellCasting) => {
        const { container } = render(<SpellCasting magicItem={{ spellCasting }} />);
        return textOf(container);
    };

    it('renders nothing for a missing or unreadable spell_casting block', () => {
        const missing = render(<SpellCasting magicItem={{}} />);
        expect(missing.container.firstChild).toBeNull();
        const empty = render(<SpellCasting magicItem={{ spellCasting: {} }} />);
        expect(empty.container.firstChild).toBeNull();
    });

    describe('fields the old renderer ignored', () => {
        // Amulet of the Planes: the single spell the item grants, plus its casting ability.
        it('renders spell_name as the granted spell', () => {
            expect(renderWith({ spell_name: 'Plane Shift' })).toContain('Granted Spell: Plane Shift');
        });

        it('renders ability and skill on one line', () => {
            expect(renderWith({ ability: 'Intelligence', skill: 'Arcana' }))
                .toContain('Ability: Intelligence (Arcana)');
        });

        it('renders an ability with no skill', () => {
            expect(renderWith({ ability: 'Intelligence' })).toContain('Ability: Intelligence');
        });

        it('renders a skill with no ability', () => {
            expect(renderWith({ skill: 'Arcana' })).toContain('Ability: Arcana');
        });

        it('renders level, range, times and the storage limits', () => {
            const text = renderWith({
                level: 9, range: '30 feet', times: '1d3', max_spell_level: 5, max_storage_levels: 5,
            });
            expect(text).toContain('Spell Level: 9');
            expect(text).toContain('Range: 30 feet');
            expect(text).toContain('Uses: 1d3');
            expect(text).toContain('Max Spell Level: 5');
            expect(text).toContain('Max Storage Levels: 5');
        });

        it('does not render an empty string as a label', () => {
            expect(renderWith({ range: '', level: null })).not.toContain('Range:');
        });
    });

    describe('spells', () => {
        it('renders level and charge cost, pluralising a cost of one, and cost with no level', () => {
            const text = renderWith({
                spells: [
                    { name: 'Fireball', level: 3, charge_cost: 3 },
                    { name: 'Burning Hands', level: 2, charge_cost: 1 },
                    { name: 'Daylight', charge_cost: 1 },
                ],
            });
            expect(text).toContain('- Fireball (3 level, 3 charges)');
            expect(text).toContain('- Burning Hands (2 level, 1 charge)');
            expect(text).toContain('- Daylight (1 charge)');
        });

        // Hag Eye / Helm of Telepathy / Instrument of the Bards carry bare strings. Reading .name
        // off a string used to produce "- undefined (undefined level, undefined charge)".
        it('renders a plain-string spell without crashing', () => {
            const text = renderWith({ spells: ['Darkvision', 'See Invisibility'] });
            expect(text).toContain('- Darkvision');
            expect(text).toContain('- See Invisibility');
            expect(text).not.toContain('undefined');
        });

        // Helm of Brilliance spells carry the gem they are stored in instead of a level.
        it('renders the storage component in place of a level', () => {
            const text = renderWith({ spells: [{ name: 'Daylight', component: 'opal' }] });
            expect(text).toContain('- Daylight (opal)');
        });

        // Ring of Animal Influence / Wand of Fear
        it('appends a note after the charge cost', () => {
            const text = renderWith({
                spells: [{ name: 'Fear', charge_cost: 1, note: 'affects Beasts only' }],
            });
            expect(text).toContain('- Fear (1 charge) — affects Beasts only');
        });

        it('renders a name with no details at all', () => {
            expect(renderWith({ spells: [{ name: 'Plane Shift' }] })).toContain('- Plane Shift');
        });
    });

    it('keeps the save DC and attack bonus lines', () => {
        const text = renderWith({ save_dc: 15, attack_bonus: 5 });
        expect(text).toContain('Save DC: 15');
        expect(text).toContain('Spell Attack Bonus: 5');
    });

    // Enspelled Armor: the save DC is prose, not a number — a numeric type check here
    // would silently drop the line for that item.
    it('passes a prose save DC through', () => {
        expect(renderWith({ save_dc: 'varies by spell level' }))
            .toContain('Save DC: varies by spell level');
    });
});
