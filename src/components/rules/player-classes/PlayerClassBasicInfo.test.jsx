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

    it('displays description', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{ description: 'A brave warrior' }}
                getNameString={mockGetNameString}
            />
        );
        expect(screen.getByText(/A brave warrior/)).toBeInTheDocument();
    });

    it('displays hit die', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{ description: 'test', hit_die: 10 }}
                getNameString={mockGetNameString}
            />
        );
        expect(screen.getByText(/Hit Die/)).toBeInTheDocument();
        expect(screen.getByText(/d10/)).toBeInTheDocument();
    });

    it('displays proficiencies', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    proficiencies: ['Simple weapons', 'Martial weapons'],
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(screen.getByText(/Proficiencies/)).toBeInTheDocument();
        expect(screen.getByText(/Simple weapons/)).toBeInTheDocument();
    });

    it('displays proficiency choices', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    proficiency_choices: [{ choose: 2, from: ['History', 'Perception'] }],
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(screen.getByText(/Choose 2/)).toBeInTheDocument();
        expect(screen.getByText(/History/)).toBeInTheDocument();
    });

    it('displays saving throws', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    saving_throws: ['Strength', 'Constitution'],
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(screen.getByText(/Saving Throws/)).toBeInTheDocument();
        expect(screen.getByText(/Strength/)).toBeInTheDocument();
    });

    it('displays starting wealth', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    starting_wealth: '5d4 x 10 gp',
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(screen.getByText(/Starting Wealth/)).toBeInTheDocument();
        expect(screen.getByText(/5d4 x 10 gp/)).toBeInTheDocument();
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
        expect(screen.getByText(/Proficiency Choices/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('Choose 3 from Light Armor, Medium Armor');
        expect(document.body.textContent).toContain('Choose 2 from Simple Weapons');
    });

    it('keeps the single-choice label as Proficiencies', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    proficiency_choices: [{ choose: 2, from: ['History'] }],
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(document.body.textContent).toContain('Proficiencies:');
        expect(document.body.textContent).not.toContain('Proficiency Choices');
    });

    it('displays languages', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{ description: 'test', hit_die: 10, languages: ["Druidic"] }}
                getNameString={mockGetNameString}
            />
        );
        expect(screen.getByText(/Languages/)).toBeInTheDocument();
        expect(document.body.textContent).toContain('Druidic');
    });

    it('skips an empty languages array', () => {
        const { container } = render(
            <PlayerClassBasicInfo
                playerClass={{ description: 'test', hit_die: 10, languages: [] }}
                getNameString={mockGetNameString}
            />
        );
        expect(container.textContent).not.toContain('Languages');
    });

    it('displays language choices', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    language_choices: { choose: 1, from: ['Celestial', 'Draconic'] },
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(document.body.textContent).toContain('Choose 1 from Celestial, Draconic');
    });

    it('shows spellcasting ability only where the class casts', () => {
        const casting = {
            description: 'test',
            hit_die: 10,
            spell_casting_ability: 'Intelligence',
            class_levels: [{ level: 1, spellcasting: { cantrips_known: 0 } }],
        };
        const { unmount } = render(
            <PlayerClassBasicInfo playerClass={casting} getNameString={mockGetNameString} />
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

    it('shows spellcasting ability when it comes from a subclass', () => {
        render(
            <PlayerClassBasicInfo
                playerClass={{
                    description: 'test',
                    hit_die: 10,
                    spell_casting_ability: 'Intelligence',
                    class_levels: [{ level: 1 }],
                    subclasses: [{
                        index: 'eldritch-knight',
                        class_levels: [{ level: 3, spellcasting: { cantrips_known: 0 } }],
                    }],
                }}
                getNameString={mockGetNameString}
            />
        );
        expect(document.body.textContent).toContain('Spellcasting Ability');
    });
});
