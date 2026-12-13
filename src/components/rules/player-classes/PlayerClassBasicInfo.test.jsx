// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerClassBasicInfo from './PlayerClassBasicInfo';

describe('PlayerClassBasicInfo', () => {
    const mockGetNameString = (items) => items.join(', ');

    it('returns null when playerClass is not provided', () => {
        const { container } = render(
            <PlayerClassBasicInfo playerClass={null} getNameString={mockGetNameString} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('renders every populated section', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'A brave warrior',
                    hit_die: 10,
                    proficiencies: ['Simple weapons', 'Martial weapons'],
                    proficiency_choices: [{ choose: 2, from: ['History', 'Perception'] }],
                    saving_throws: ['Strength', 'Constitution'],
                    languages: ['Common', 'Draconic'],
                    language_choices: { choose: 1, from: ['Celestial', 'Draconic'] },
                    starting_wealth: '5d4 x 10 gp',
                }}
                getNameString={mockGetNameString}
            />
        );
        const text = document.body.textContent;
        expect(screen.getByText(/A brave warrior/)).toBeInTheDocument();
        expect(text).toContain('Hit Die:');
        expect(text).toContain('d10');
        // Single proficiency choice keeps the 'Proficiencies' label (not 'Proficiency Choices')
        expect(text).toContain('Proficiencies:');
        expect(text).toContain('Simple weapons, Martial weapons');
        expect(text).toContain('Choose 2 from History, Perception');
        expect(text).toContain('Saving Throws:');
        expect(text).toContain('Strength, Constitution');
        expect(text).toContain('Languages:');
        expect(text).toContain('Common, Draconic');
        expect(text).toContain('Choose 1 from Celestial, Draconic');
        expect(text).toContain('Starting Wealth:');
        expect(text).toContain('5d4 x 10 gp');
    });

    it('omits sections with no data', () => {
        const { container } = render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    languages: [],
                    starting_wealth: '5d4 x 10 gp',
                }}
                getNameString={mockGetNameString}
            />
        );
        const text = container.textContent;
        expect(text).toContain('Hit Die:');
        expect(text).toContain('Starting Wealth:');
        expect(text).not.toContain('Proficienc');
        expect(text).not.toContain('Saving Throws');
        expect(text).not.toContain('Languages');
        expect(text).not.toContain('Spellcasting Ability');
    });

    it('displays every proficiency choice, not just the first', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    proficiency_choices: [
                        { choose: 3, from: ['Light Armor', 'Medium Armor'] },
                        { choose: 2, from: ['Simple Weapons'] },
                    ],
                }}
                getNameString={mockGetNameString}
            />
        );
        const text = document.body.textContent;
        expect(text).toContain('Proficiency Choices');
        expect(text).toContain('Choose 3 from Light Armor, Medium Armor');
        expect(text).toContain('Choose 2 from Simple Weapons');
    });

    it('shows spellcasting ability only where the class actually casts', () => {
        const { unmount } = render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    spell_casting_ability: 'Intelligence',
                    class_levels: [{ level: 1, spellcasting: { cantrips_known: 0 } }],
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(document.body.textContent).toContain('Spellcasting Ability');
        unmount();

        // 5e Barbarian: placeholder ability, no spellcasting anywhere → suppressed.
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 12,
                    spell_casting_ability: 'Intelligence',
                    class_levels: [{ level: 1 }],
                    subclasses: [{ index: 'berserker', class_levels: [{ level: 3 }] }],
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(document.body.textContent).not.toContain('Spellcasting Ability');
    });
});