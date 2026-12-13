// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import PlayerClass2024CoreTraits from './PlayerClass2024CoreTraits';

describe('PlayerClass2024CoreTraits', () => {
    it('renders nothing when no playerClass is provided', () => {
        const { container } = render(<PlayerClass2024CoreTraits playerClass={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders every core trait row from a fully populated class', () => {
        const playerClass = {
            primary_ability: 'Strength',
            hit_point_die: 'd12',
            saving_throw_proficiencies: ['Strength', 'Constitution'],
            skill_proficiencies: 'Choose 2 from: Athletics, Perception',
            weapon_proficiencies: 'Simple weapons, martial weapons',
            armor_training: 'Light armor, medium armor, shields',
            tool_proficiencies: "Artisan's tools",
            languages: ['Common', 'Elvish'],
            starting_equipment: 'Leather armor, longsword, shield',
        };
        const { container } = render(<PlayerClass2024CoreTraits playerClass={playerClass} />);
        const text = container.textContent;
        expect(text).toContain('Core Traits');
        expect(text).toContain('Primary Ability:');
        expect(text).toContain('Strength');
        expect(text).toContain('Hit Die:');
        expect(text).toContain('d12');
        expect(text).toContain('Saving Throw Proficiencies:');
        expect(text).toContain('Strength, Constitution');
        expect(text).toContain('Skill Proficiencies:');
        expect(text).toContain('Choose 2 from: Athletics, Perception');
        expect(text).toContain('Weapon Proficiencies:');
        expect(text).toContain('Simple weapons, martial weapons');
        expect(text).toContain('Armor Training:');
        expect(text).toContain('Light armor, medium armor, shields');
        expect(text).toContain('Tool Proficiencies:');
        expect(text).toContain("Artisan's tools");
        expect(text).toContain('Languages:');
        expect(text).toContain('Common, Elvish');
        expect(text).toContain('Starting Equipment:');
        expect(text).toContain('Leather armor, longsword, shield');
    });

    it('formats the hit die whether it arrives as a number or a string', () => {
        const asNumber = render(<PlayerClass2024CoreTraits playerClass={{ hit_point_die: 12 }} />);
        expect(asNumber.container.textContent).toContain('Hit Die:');
        expect(asNumber.container.textContent).toContain('d12');

        const asString = render(<PlayerClass2024CoreTraits playerClass={{ hit_point_die: 'd10' }} />);
        expect(asString.container.textContent).toContain('Hit Die:');
        expect(asString.container.textContent).toContain('d10');
    });

    // The data carries three near-identically-named keys for this one concept; each must map
    // to the single shared "Skill Proficiencies" row (user decision recorded in the plan README).
    it('shows each of the three skill-proficiency key spellings under the shared label', () => {
        const cases = {
            skill_proficiency_choices: 'Choose any 2 from Nature',
            skill_proficiencies_choices: 'Choose 2 from History, Insight',
            skill_proficiencies: 'Choose 2: Acrobatics, Stealth',
        };
        for (const [key, value] of Object.entries(cases)) {
            const { container } = render(<PlayerClass2024CoreTraits playerClass={{ [key]: value }} />);
            expect(container.textContent).toContain('Skill Proficiencies:');
            expect(container.textContent).toContain(value);
        }
    });

    it('prefers the first skill-proficiency key when several are present', () => {
        const { container } = render(
            <PlayerClass2024CoreTraits
                playerClass={{
                    skill_proficiency_choices: 'Choose any 2 from Nature',
                    skill_proficiencies: 'Choose 2: Stealth',
                }}
            />
        );
        expect(container.textContent).toContain('Choose any 2 from Nature');
        expect(container.textContent).not.toContain('Choose 2: Stealth');
    });

    it('renders language choices via the shared ChoiceInfo row', () => {
        const { container } = render(
            <PlayerClass2024CoreTraits
                playerClass={{ language_choices: { choose: 1, from: ['Celestial', 'Draconic'] } }}
            />
        );
        expect(container.textContent).toContain('Choose 1 from Celestial, Draconic');
    });

    it('omits rows whose value is empty', () => {
        const noLanguages = render(<PlayerClass2024CoreTraits playerClass={{ languages: [] }} />);
        expect(noLanguages.container.textContent).not.toContain('Languages');

        const noTools = render(<PlayerClass2024CoreTraits playerClass={{ tool_proficiencies: '' }} />);
        expect(noTools.container.textContent).not.toContain('Tool Proficiencies');
    });

    it('shows the spellcasting ability only for classes that actually cast', () => {
        const casting = render(
            <PlayerClass2024CoreTraits
                playerClass={{
                    spell_casting_ability: 'Intelligence',
                    class_levels: [{ level: 1, spellcasting: { spellCastingAbility: 'Intelligence' } }],
                }}
            />
        );
        expect(casting.container.textContent).toContain('Spellcasting Ability');

        const nonCasting = render(
            <PlayerClass2024CoreTraits
                playerClass={{
                    spell_casting_ability: 'Intelligence',
                    class_levels: [{ level: 1 }],
                    majors: [],
                }}
            />
        );
        expect(nonCasting.container.textContent).not.toContain('Spellcasting Ability');
    });
});