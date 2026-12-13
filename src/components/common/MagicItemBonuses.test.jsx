// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import Bonuses from './MagicItemBonuses';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

const textOf = (container) => container.innerHTML.replace(/<[^>]*>/g, '');

describe('MagicItemBonuses', () => {
    // The null case, attack/damage/AC/saving-throw/ability-check bonuses and the
    // ability-score-increase-with-maximum case are covered in MagicItemSections.test.jsx,
    // which exercises this same component; signing of 0/negative/prose values is covered
    // in utils/fieldFormatters.test.js. This file covers only what is unique to it.
    const renderWith = (bonuses) => {
        const { container } = render(<Bonuses magicItem={{ bonuses }} />);
        return textOf(container);
    };

    // The old if-chain silently dropped these five keys that exist in the data.
    it.each([
        ['spell_attack_bonus', 2, 'Spell Attack Bonus: +2'],
        ['spell_save_dc_bonus', 1, 'Spell Save DC Bonus: +1'],
        ['strength_check_bonus', 5, 'Strength Check Bonus: +5'],
        ['proficiency_bonus', 1, 'Proficiency Bonus: +1'],
    ])('renders %s as "%s"', (field, value, expected) => {
        expect(renderWith({ [field]: value })).toContain(expected);
    });

    describe('the ability / abilities pair', () => {
        // Gloves of Swimming and Climbing uses the singular, Gloves of Thievery the plural.
        it.each([
            [{ ability: 'Strength (Athletics)' }, 'Ability Checks: Strength (Athletics)'],
            [{ abilities: ['Dexterity (Sleight of Hand)', 'Dexterity (lockpicking)'] },
                'Ability Checks: Dexterity (Sleight of Hand), Dexterity (lockpicking)'],
        ])('renders the %j bonus field', (bonuses, expected) => {
            expect(renderWith(bonuses)).toContain(expected);
        });

        it('prefers the plural when both are present', () => {
            const text = renderWith({ ability: 'X', abilities: ['Y'] });
            expect(text).toContain('Ability Checks: Y');
            expect(text).not.toContain('Ability Checks: X');
        });
    });

    // Robe of the Archmagi: a prose AC bonus. The old code produced
    // "AC Bonus: +Dexterity modifier (when not wearing armor)".
    it('does not sign a prose bonus', () => {
        const text = renderWith({ ac_bonus: 'Dexterity modifier (when not wearing armor)' });
        expect(text).toContain('AC Bonus: Dexterity modifier (when not wearing armor)');
        expect(text).not.toContain('+Dexterity');
    });

    // 6 of the 24 items carry no `maximum`; the old code printed "(max undefined)".
    it('omits the maximum when absent', () => {
        const text = renderWith({
            ability_score_increase: { ability: 'Constitution', amount: 2 },
        });
        expect(text).toContain('Ability Score Increase: +2 to Constitution');
        expect(text).not.toContain('undefined');
    });

    it('renders the header for an empty bonuses block', () => {
        expect(renderWith({})).toContain('Bonuses:');
    });

    it('renders a zero bonus rather than hiding it', () => {
        // 0 is falsy; the old `if (attack_bonus)` check dropped the line entirely.
        expect(renderWith({ attack_bonus: 0 })).toContain('Attack Bonus: 0');
    });
});