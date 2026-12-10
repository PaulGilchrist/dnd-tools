import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerClass2024CoreTraits from './PlayerClass2024CoreTraits';

describe('PlayerClass2024CoreTraits', () => {
    it('returns null when playerClass is not provided', () => {
        const { container } = render(<PlayerClass2024CoreTraits playerClass={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays core traits heading', () => {
        const playerClass = {
            primary_ability: 'Strength',
            hit_point_die: 12,
            saving_throw_proficiencies: ['Strength', 'Constitution'],
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText('Core Traits')).toBeInTheDocument();
    });

    it('displays primary ability', () => {
        const playerClass = {
            primary_ability: 'Strength',
            hit_point_die: 12,
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Primary Ability/)).toBeInTheDocument();
        expect(screen.getByText(/Strength/)).toBeInTheDocument();
    });

    it('formats hit die from number', () => {
        const playerClass = {
            hit_point_die: 12,
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Hit Die/)).toBeInTheDocument();
        expect(screen.getByText(/d12/)).toBeInTheDocument();
    });

    it('formats hit die from string', () => {
        const playerClass = {
            hit_point_die: 'd10',
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Hit Die/)).toBeInTheDocument();
        expect(screen.getByText(/d10/)).toBeInTheDocument();
    });

    it('displays saving throw proficiencies', () => {
        const playerClass = {
            saving_throw_proficiencies: ['Strength', 'Constitution'],
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Saving Throw Proficiencies/)).toBeInTheDocument();
        expect(screen.getByText(/Strength/)).toBeInTheDocument();
        expect(screen.getByText(/Constitution/)).toBeInTheDocument();
    });

    it('displays skill proficiencies', () => {
        const playerClass = {
            skill_proficiency_choices: 'Choose 2 from: Athletics, Perception',
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Skill Proficiencies/)).toBeInTheDocument();
        expect(screen.getByText(/Athletics/)).toBeInTheDocument();
    });

    it('displays weapon proficiencies', () => {
        const playerClass = {
            weapon_proficiencies: 'Simple weapons, martial weapons',
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Weapon Proficiencies/)).toBeInTheDocument();
        expect(screen.getByText(/Simple weapons/)).toBeInTheDocument();
    });

    it('displays armor training', () => {
        const playerClass = {
            armor_training: 'Light armor, medium armor, shields',
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Armor Training/)).toBeInTheDocument();
        expect(screen.getByText(/Light armor/)).toBeInTheDocument();
    });

    it('displays tool proficiencies', () => {
        const playerClass = {
            tool_proficiencies: 'Choose one type of artisan\'s tools',
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Tool Proficiencies/)).toBeInTheDocument();
    });

    it('displays starting equipment', () => {
        const playerClass = {
            starting_equipment: 'Leather armor, longsword, shield',
        };
        render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        expect(screen.getByText(/Starting Equipment/)).toBeInTheDocument();
        expect(screen.getByText(/Leather armor/)).toBeInTheDocument();
    });
});

describe('PlayerClass2024CoreTraits — plan 02 fields', () => {
    it('renders languages', () => {
        render(<PlayerClass2024CoreTraits playerClass={{ languages: ['Druidic'] }} />);
        expect(document.body.textContent).toContain('Languages:');
        expect(document.body.textContent).toContain('Druidic');
    });

    it('skips an empty languages array', () => {
        const { container } = render(<PlayerClass2024CoreTraits playerClass={{ languages: [] }} />);
        expect(container.textContent).not.toContain('Languages');
    });

    it('renders language choices', () => {
        render(
            <PlayerClass2024CoreTraits
                playerClass={{ language_choices: { choose: 1, from: ['Celestial', 'Draconic'] } }}
            />
        );
        expect(document.body.textContent).toContain('Choose 1 from Celestial, Draconic');
    });

    // All three key spellings collapse into a single "Skill Proficiencies" row (see the user
    // decision recorded in the plan README); the first key present wins.
    it('renders skill_proficiencies_choices under the shared label', () => {
        render(
            <PlayerClass2024CoreTraits
                playerClass={{ skill_proficiencies_choices: 'Choose 2 from History, Insight' }}
            />
        );
        expect(document.body.textContent).toContain('Skill Proficiencies:');
        expect(document.body.textContent).toContain('Choose 2 from History, Insight');
    });

    it('renders skill_proficiencies (the third spelling) under the shared label', () => {
        render(
            <PlayerClass2024CoreTraits
                playerClass={{ skill_proficiencies: 'Choose 2: Acrobatics, Stealth' }}
            />
        );
        expect(document.body.textContent).toContain('Skill Proficiencies:');
        expect(document.body.textContent).toContain('Choose 2: Acrobatics, Stealth');
    });

    it('prefers skill_proficiency_choices when more than one key is present', () => {
        render(
            <PlayerClass2024CoreTraits
                playerClass={{
                    skill_proficiency_choices: 'Choose any 2 from Nature',
                    skill_proficiencies: 'Choose 2: Stealth',
                }}
            />
        );
        expect(document.body.textContent).toContain('Choose any 2 from Nature');
        expect(document.body.textContent).not.toContain('Choose 2: Stealth');
    });

    it('shows spellcasting ability only where the class casts', () => {
        const { unmount } = render(
            <PlayerClass2024CoreTraits
                playerClass={{
                    spell_casting_ability: 'Intelligence',
                    class_levels: [{ level: 1, spellcasting: { spellCastingAbility: 'Intelligence' } }],
                }}
            />
        );
        expect(document.body.textContent).toContain('Spellcasting Ability');
        unmount();

        render(
            <PlayerClass2024CoreTraits
                playerClass={{
                    spell_casting_ability: 'Intelligence',
                    class_levels: [{ level: 1 }],
                    majors: [],
                }}
            />
        );
        expect(document.body.textContent).not.toContain('Spellcasting Ability');
    });

    it('skips an empty tool_proficiencies string', () => {
        const { container } = render(<PlayerClass2024CoreTraits playerClass={{ tool_proficiencies: '' }} />);
        expect(container.textContent).not.toContain('Tool Proficiencies');
    });
});
