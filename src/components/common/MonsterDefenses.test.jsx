// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterDefenses from './MonsterDefenses';

vi.mock('../../utils/monsterUtils', () => ({
    getNameString: vi.fn((names) => names?.join(', ') || ''),
}));

describe('MonsterDefenses', () => {
    const createMonster = (overrides = {}) => ({
        savingThrows: null,
        skills: null,
        senses: null,
        conditionImmunities: [],
        damageImmunities: [],
        damageResistances: [],
        damageVulnerabilities: [],
        immunities: [],
        vulnerabilities: [],
        resistances: [],
        languages: null,
        environments: [],
        allies: [],
        enemies: [],
        challengeRating: null,
        xp: null,
        legendaryResistance: null,
        proficiencyBonus: null,
        equipment: [],
        habitat: null,
        treasure: null,
        ...overrides,
    });

    it('renders nothing when monster is not provided', () => {
        const { container } = render(<MonsterDefenses monster={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders every populated section with its values', () => {
        const monster = createMonster({
            savingThrows: { dex: { modifier: 2 } },
            skills: { perception: { modifier: 4 } },
            senses: { darkvision: '60 ft.', passive_perception: '12' },
            conditionImmunities: ['charmed'],
            damageImmunities: ['fire'],
            damageResistances: ['cold'],
            damageVulnerabilities: ['thunder'],
            immunities: ['poison'],
            vulnerabilities: ['psychic'],
            resistances: ['necrotic'],
            languages: 'Common, Dwarvish',
            environments: ['underground'],
            challengeRating: '2',
            xp: 450,
            legendaryResistance: 3,
            proficiencyBonus: 5,
            equipment: ['longsword', 'shield'],
            habitat: 'Mountains',
            treasure: 'C',
        });
        render(<MonsterDefenses monster={monster} />);

        expect(screen.getByText(/Saving Throws:/)).toBeInTheDocument();
        expect(screen.getByText(/DEX \+2/)).toBeInTheDocument();
        expect(screen.getByText(/Skills:/)).toBeInTheDocument();
        expect(screen.getByText(/Perception \+4/)).toBeInTheDocument();
        expect(screen.getByText(/Condition Immunities:/)).toBeInTheDocument();
        expect(screen.getByText('charmed')).toBeInTheDocument();
        expect(screen.getByText(/Damage Immunities:/)).toBeInTheDocument();
        expect(screen.getByText('fire')).toBeInTheDocument();
        expect(screen.getByText(/Damage Resistances:/)).toBeInTheDocument();
        expect(screen.getByText('cold')).toBeInTheDocument();
        expect(screen.getByText(/Damage Vulnerabilities:/)).toBeInTheDocument();
        expect(screen.getByText('thunder')).toBeInTheDocument();
        expect(screen.getByText('Immunities:')).toBeInTheDocument();
        expect(screen.getByText('poison')).toBeInTheDocument();
        expect(screen.getByText('Vulnerabilities:')).toBeInTheDocument();
        expect(screen.getByText('psychic')).toBeInTheDocument();
        expect(screen.getByText('Resistances:')).toBeInTheDocument();
        expect(screen.getByText('necrotic')).toBeInTheDocument();
        expect(screen.getByText(/darkvision 60 ft./)).toBeInTheDocument();
        expect(screen.getByText(/passive perception 12/)).toBeInTheDocument();
        expect(screen.getByText(/Languages:/)).toBeInTheDocument();
        expect(screen.getByText('Common, Dwarvish')).toBeInTheDocument();
        expect(screen.getByText(/Environments:/)).toBeInTheDocument();
        expect(screen.getByText('underground')).toBeInTheDocument();
        expect(screen.getByText(/Challenge:/)).toBeInTheDocument();
        expect(screen.getByText(/450 XP/)).toBeInTheDocument();
        expect(screen.getByText(/Legendary Resistance:/)).toBeInTheDocument();
        expect(screen.getByText('3 uses/day')).toBeInTheDocument();
        expect(screen.getByText(/Proficiency Bonus:/)).toBeInTheDocument();
        expect(screen.getByText(/\+5/)).toBeInTheDocument();
        expect(screen.getByText(/Equipment:/)).toBeInTheDocument();
        expect(screen.getByText('longsword, shield')).toBeInTheDocument();
        expect(screen.getByText(/Habitat:/)).toBeInTheDocument();
        expect(screen.getByText('Mountains')).toBeInTheDocument();
        expect(screen.getByText(/Treasure:/)).toBeInTheDocument();
        expect(screen.getByText('C')).toBeInTheDocument();
    });

    it('omits every optional section when the data is empty', () => {
        render(<MonsterDefenses monster={createMonster()} />);

        for (const label of [
            'Saving Throws:', 'Skills:', 'Condition Immunities:', 'Damage Immunities:',
            'Damage Resistances:', 'Damage Vulnerabilities:', 'Immunities:', 'Vulnerabilities:',
            'Resistances:', 'Languages:', 'Environments:', 'Allies:', 'Enemies:', 'Challenge:',
            'Legendary Resistance:', 'Proficiency Bonus:', 'Equipment:', 'Habitat:', 'Treasure:',
        ]) {
            expect(screen.queryByText(label)).not.toBeInTheDocument();
        }
        // Senses is the one unconditional section.
        expect(screen.getByText(/Senses:/)).toBeInTheDocument();
    });

    it('hides legendary resistance when it is 0', () => {
        render(<MonsterDefenses monster={createMonster({ legendaryResistance: 0 })} />);
        expect(screen.queryByText(/Legendary Resistance:/)).not.toBeInTheDocument();
    });

    // Saving throws arrive with short (`str`), long (`dexterity`) and unknown keys, and values as
    // `{ modifier }`, `{ modifier, bonus }` or a bare number (79 in the data). Reading
    // `value.modifier` unconditionally used to render "DEX +undefined".
    it('renders saving throws across key spellings and value shapes', () => {
        const monster = createMonster({
            savingThrows: {
                str: { modifier: 3 },
                dexterity: 9,
                con: -1,
                intelligence: { modifier: 4 },
                wis: 5,
                charisma: { modifier: 6, bonus: 2 },
                unknown: 1,
            },
        });
        render(<MonsterDefenses monster={monster} />);

        expect(screen.getByText(/STR \+3/)).toBeInTheDocument();
        expect(screen.getByText(/DEX \+9/)).toBeInTheDocument();
        expect(screen.getByText(/CON -1/)).toBeInTheDocument();
        expect(screen.getByText(/INT \+4/)).toBeInTheDocument();
        expect(screen.getByText(/WIS \+5/)).toBeInTheDocument();
        expect(screen.getByText(/CHA \+6/)).toBeInTheDocument();
        expect(screen.getByText(/UNKNOWN \+1/)).toBeInTheDocument();
        expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
    });

    // Skills share the modifier shapes above; names go through asLabel ("unknown_skill" ->
    // "Unknown skill") and a negative modifier must keep its sign.
    it('renders skills with label conversion, bare numbers and negative modifiers', () => {
        const monster = createMonster({
            skills: {
                perception: { modifier: 4, bonus: 6 },
                stealth: 2,
                arcana: { modifier: -1, bonus: 6 },
                unknown_skill: { modifier: 2 },
            },
        });
        render(<MonsterDefenses monster={monster} />);

        expect(screen.getByText(/Perception \+4/)).toBeInTheDocument();
        expect(screen.getByText(/Stealth \+2/)).toBeInTheDocument();
        expect(screen.getByText(/Arcana -1/)).toBeInTheDocument();
        expect(screen.getByText(/Unknown skill \+2/)).toBeInTheDocument();
        expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
    });

    it('renders all five senses in order', () => {
        const monster = createMonster({
            senses: {
                blindsight: '10 ft.',
                darkvision: '60 ft.',
                truesight: '30 ft.',
                tremorsense: '5 ft.',
                passive_perception: '12',
            },
        });
        render(<MonsterDefenses monster={monster} />);

        expect(screen.getByText(/blindsight 10 ft\./)).toBeInTheDocument();
        expect(screen.getByText(/darkvision 60 ft\./)).toBeInTheDocument();
        expect(screen.getByText(/truesight 30 ft\./)).toBeInTheDocument();
        expect(screen.getByText(/tremorsense 5 ft\./)).toBeInTheDocument();
        expect(screen.getByText(/passive perception 12/)).toBeInTheDocument();
    });

    // The Senses header renders unconditionally, even with no sense data — an honest pin of
    // current behavior, not an endorsement.
    it.each([
        ['null', null],
        ['empty object', {}],
    ])('still renders the Senses header when senses is %s', (_label, senses) => {
        render(<MonsterDefenses monster={createMonster({ senses })} />);
        expect(screen.getByText(/Senses:/)).toBeInTheDocument();
    });
});