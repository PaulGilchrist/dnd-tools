import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import Bonuses from './MagicItemBonuses';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

const textOf = (container) => container.innerHTML.replace(/<[^>]*>/g, '');

describe('MagicItemBonuses', () => {
    const renderWith = (bonuses) => {
        const { container } = render(<Bonuses magicItem={{ bonuses }} />);
        return textOf(container);
    };

    it('renders nothing without a bonuses block', () => {
        const { container } = render(<Bonuses magicItem={{}} />);
        expect(container.firstChild).toBeNull();
    });

    describe('keys the old if-chain dropped', () => {
        it('renders a spell attack bonus', () => {
            expect(renderWith({ spell_attack_bonus: 2 })).toContain('Spell Attack Bonus: +2');
        });

        it('renders a spell save DC bonus', () => {
            expect(renderWith({ spell_save_dc_bonus: 1 })).toContain('Spell Save DC Bonus: +1');
        });

        it('renders a strength check bonus', () => {
            expect(renderWith({ strength_check_bonus: 5 })).toContain('Strength Check Bonus: +5');
        });

        it('renders a proficiency bonus', () => {
            expect(renderWith({ proficiency_bonus: 1 })).toContain('Proficiency Bonus: +1');
        });
    });

    describe('the ability / abilities pair', () => {
        // Gloves of Swimming and Climbing uses the singular, Gloves of Thievery the plural.
        it('renders a singular ability', () => {
            expect(renderWith({ ability: 'Strength (Athletics)' }))
                .toContain('Ability Checks: Strength (Athletics)');
        });

        it('renders a plural abilities list', () => {
            expect(renderWith({ abilities: ['Dexterity (Sleight of Hand)', 'Dexterity (lockpicking)'] }))
                .toContain('Ability Checks: Dexterity (Sleight of Hand), Dexterity (lockpicking)');
        });

        it('prefers the plural when both are present', () => {
            const text = renderWith({ ability: 'X', abilities: ['Y'] });
            expect(text).toContain('Ability Checks: Y');
            expect(text).not.toContain('Ability Checks: X');
        });
    });

    describe('signing', () => {
        it('signs a numeric bonus', () => {
            expect(renderWith({ attack_bonus: 3 })).toContain('Attack Bonus: +3');
        });

        // Robe of the Archmagi: a prose AC bonus. The old code produced
        // "AC Bonus: +Dexterity modifier (when not wearing armor)".
        it('does not sign a prose bonus', () => {
            const text = renderWith({ ac_bonus: 'Dexterity modifier (when not wearing armor)' });
            expect(text).toContain('AC Bonus: Dexterity modifier (when not wearing armor)');
            expect(text).not.toContain('+Dexterity');
        });

        it('does not sign a range expressed as prose', () => {
            expect(renderWith({ damage_bonus: '1-3 based on rarity' }))
                .toContain('Damage Bonus: 1-3 based on rarity');
        });

        it('does not sign a negative number', () => {
            expect(renderWith({ attack_bonus: -2 })).toContain('Attack Bonus: -2');
        });
    });

    describe('ability score increase', () => {
        it('renders amount, ability and maximum', () => {
            const text = renderWith({
                ability_score_increase: { ability: 'Constitution', amount: 19, maximum: 20 },
            });
            expect(text).toContain('Ability Score Increase: +19 to Constitution (max 20)');
        });

        // 6 of the 24 items carry no `maximum`; the old code printed "(max undefined)".
        it('omits the maximum when absent', () => {
            const text = renderWith({
                ability_score_increase: { ability: 'Constitution', amount: 2 },
            });
            expect(text).toContain('Ability Score Increase: +2 to Constitution');
            expect(text).not.toContain('undefined');
        });
    });

    it('renders the header even when every key is absent', () => {
        expect(renderWith({})).toContain('Bonuses:');
    });

    it('renders a zero bonus rather than hiding it', () => {
        // 0 is falsy; the old `if (attack_bonus)` check dropped the line entirely.
        expect(renderWith({ attack_bonus: 0 })).toContain('Attack Bonus: 0');
    });
});