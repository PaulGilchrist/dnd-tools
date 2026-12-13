// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerClass2024Majors from './PlayerClass2024Majors';

// scrollIntoView's gating behaviour (skip on cold deep-link mount, fire on user-initiated
// change) is covered end-to-end in PlayerClasses.urlSync.test.jsx; here it only needs to
// exist so effects don't throw in jsdom.
vi.mock('../../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

describe('PlayerClass2024Majors', () => {
    const mockPlayerClass = {
        majors: [
            {
                name: 'Path of the Berserker',
                subtitle: 'Berserker',
                description: 'A furious warrior.',
                features: [
                    { level: 3, name: 'Frenzy', description: 'You can go into a frenzy.' },
                ],
                spells: [],
            },
            {
                name: 'Path of the Totem Warrior',
                subtitle: 'Totem Warrior',
                description: 'A spiritual warrior.',
                features: [
                    { level: 3, name: 'Totem Spirit', description: 'Choose a totem spirit.' },
                ],
                spells: [{ name: 'Hunter\'s Mark', level: 1 }],
            },
        ],
    };

    const onShowMajor = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each([
        ['missing majors', {}],
        ['empty majors array', { majors: [] }],
    ])('returns null when the playerClass has %s', (_label, playerClass) => {
        const { container } = render(
            <PlayerClass2024Majors
                playerClass={playerClass}
                shownMajor=""
                onShowMajor={onShowMajor}
                majorFeatures={[]}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it('renders the Major Options heading and every major with its subtitle', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor=""
                onShowMajor={onShowMajor}
                majorFeatures={[]}
            />
        );
        expect(screen.getByText('Major Options')).toBeInTheDocument();
        expect(screen.getByText('Path of the Berserker')).toBeInTheDocument();
        expect(screen.getByText('Path of the Totem Warrior')).toBeInTheDocument();
        expect(screen.getByText('Berserker')).toBeInTheDocument();
        expect(screen.getByText('Totem Warrior')).toBeInTheDocument();
    });

    // The component is controlled by `shownMajor` (issue S2): clicking notifies the parent, and the
    // parent decides what is expanded. These tests assert the contract, not internal state.
    it('shows the description and level-3 feature of the shown major', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={onShowMajor}
            />
        );
        expect(screen.getByText(/A furious warrior/)).toBeInTheDocument();
        expect(screen.getByText(/Frenzy/)).toBeInTheDocument();
    });

    it('hides major features gained above the shown level', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor="Path of the Berserker"
                shownLevel={2}
                onShowMajor={onShowMajor}
            />
        );
        expect(screen.getByText(/A furious warrior/)).toBeInTheDocument();
        expect(screen.queryByText(/Frenzy/)).not.toBeInTheDocument();
    });

    it('toggles by reporting the clicked major name, or an empty string when collapsing', () => {
        const { rerender } = render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor=""
                onShowMajor={onShowMajor}
            />
        );
        screen.getByText('Path of the Berserker').closest('.card-header').click();
        expect(onShowMajor).toHaveBeenCalledWith('Path of the Berserker');

        rerender(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={onShowMajor}
            />
        );
        screen.getByText('Path of the Berserker').closest('.card-header').click();
        expect(onShowMajor).toHaveBeenCalledWith('');
    });

    it('renders bonus proficiencies, skill proficiencies, hit points, choices and spellcasting ability', () => {
        render(
            <PlayerClass2024Majors
                playerClass={{
                    majors: [{
                        name: 'College of Lore',
                        bonus_proficiencies: ['Medium Armor', 'Shields'],
                        bonus_skill_proficiencies: 3,
                        hit_point_bonus_per_level: 1,
                        skill_proficiencies_choices: [{ choose: 1, from: ['Skill: Deception', 'Skill: Performance'] }],
                        spell_casting_ability: 'Charisma',
                        features: [],
                        spells: [],
                    }],
                }}
                shownMajor="College of Lore"
                shownLevel={3}
                onShowMajor={onShowMajor}
            />
        );
        // NB the label/value separator is `&nbsp;` (U+00A0), so pair label with value.
        const text = document.body.textContent;
        expect(text).toContain('Bonus Proficiencies:\u00a0Medium Armor, Shields');
        expect(text).toContain('Bonus Skill Proficiencies:\u00a03');
        expect(text).toContain('Hit Points per Level:\u00a0+1');
        expect(text).toContain('Choose 1 from Skill: Deception, Skill: Performance');
        expect(text).toContain('Spellcasting Ability:\u00a0Charisma');
    });

    it('renders the wild magic surge table', () => {
        render(
            <PlayerClass2024Majors
                playerClass={{
                    majors: [{
                        name: 'Wild Magic Sorcery',
                        wild_magic_surge_table: [
                            { min: 1, max: 1, effect: 'Burst of chaotic energy' },
                            { min: 2, max: 4, effect: 'Your magic transforms you' },
                        ],
                        features: [],
                        spells: [],
                    }],
                }}
                shownMajor="Wild Magic Sorcery"
                shownLevel={3}
                onShowMajor={onShowMajor}
            />
        );
        expect(screen.getByText('Wild Magic Surge')).toBeInTheDocument();
        expect(screen.getByText('Burst of chaotic energy')).toBeInTheDocument();
        expect(document.body.textContent).toContain('2-4');
    });

    it('groups subclass spells by land type', () => {
        render(
            <PlayerClass2024Majors
                playerClass={{
                    majors: [{
                        name: 'Circle of the Land',
                        spells: [
                            { name: 'Blur', level: 3, landType: 'arid' },
                            { name: 'Ice Storm', level: 5, landType: 'polar' },
                            { name: 'Barkskin', level: 2 },
                        ],
                        features: [],
                    }],
                }}
                shownMajor="Circle of the Land"
                shownLevel={5}
                onShowMajor={onShowMajor}
            />
        );
        expect(screen.getByText('Arid:')).toBeInTheDocument();
        expect(screen.getByText('Polar:')).toBeInTheDocument();
        expect(screen.getByText('Other:')).toBeInTheDocument();
        expect(screen.getByText('Blur')).toBeInTheDocument();
    });
});

describe('PlayerClass2024Majors — spellcasting data', () => {
    it('renders nothing for an all-zero spellcasting block (Q3) but keeps other fields', () => {
        render(
            <PlayerClass2024Majors
                playerClass={{
                    majors: [{
                        name: 'Warrior of Mercy',
                        spell_casting_ability: 'Wisdom',
                        spellcasting: {
                            cantrips_known: 0,
                            prepared_spells: 0,
                            spell_type: 'known',
                            spell_slots_level_1: 0,
                            spell_slots_level_2: 0,
                        },
                        bonus_proficiencies: ['Skill: Insight'],
                        features: [],
                    }],
                }}
                shownMajor="Warrior of Mercy"
                shownLevel={3}
                onShowMajor={vi.fn()}
            />
        );
        expect(document.body.textContent).not.toContain('Spells:');
        expect(document.body.textContent).not.toContain('Spell Slots');
        // The non-spellcasting fields still render.
        expect(document.body.textContent).toContain('Skill: Insight');
        expect(document.body.textContent).toContain('Wisdom');
    });

    it('renders a spellcasting block that has real data', () => {
        render(
            <PlayerClass2024Majors
                playerClass={{
                    majors: [{
                        name: 'Divine Soul',
                        spellcasting: { spell_slots_level_1: 2, spell_type: 'prepared' },
                        features: [],
                    }],
                }}
                shownMajor="Divine Soul"
                shownLevel={3}
                onShowMajor={vi.fn()}
            />
        );
        expect(document.body.textContent).toContain('2 of level 1');
    });

    it('renders a major feature casting time and proficiency choices', () => {
        render(
            <PlayerClass2024Majors
                playerClass={{
                    majors: [{
                        name: 'Circle of the Land',
                        features: [{
                            name: "Land's Aid",
                            level: 3,
                            casting_time: '1 action',
                            description: 'You can briefly alter the geography of your current location.',
                            proficiency_choices: [{ choose: 1, from: ["Tool: Cook's Utensils"] }],
                        }],
                    }],
                }}
                shownMajor="Circle of the Land"
                shownLevel={3}
                onShowMajor={vi.fn()}
            />
        );
        expect(document.body.textContent).toContain("Land's Aid");
        expect(document.body.textContent).toContain('1 action');
        expect(document.body.textContent).toContain('Proficiencies:');
        expect(document.body.textContent).toContain("Choose 1 from Tool: Cook's Utensils");
    });
});

// The repo-wide expanded-card convention is `.card.active` — App.css `.card.active>.card-header`
// paints the expanded header. The major accordion is CONTROLLED by `shownMajor` (issue S2), so the
// class rides the prop: exactly one card is active while expanded, none when collapsed, and a swap
// moves .active to the newly shown major.
describe('PlayerClass2024Majors — .active expansion convention', () => {
    const accordionClass = {
        majors: [
            { name: 'Path of the Berserker', features: [], spells: [] },
            { name: 'Path of the Totem Warrior', features: [], spells: [] },
        ],
    };
    const noop = vi.fn();

    it('tracks exactly one active card across expand, collapse and swap', () => {
        const { container, rerender } = render(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={noop}
            />
        );
        expect(container.querySelector('.card.major-card.active')).toHaveClass(
            'card', 'major-card', 'active'
        );
        expect(container.querySelector('.major-card.active').id).toBe('major-Path of the Berserker');
        expect(container.querySelectorAll('.major-card.active')).toHaveLength(1);
        expect(container.querySelectorAll('.card.major-card')).toHaveLength(2);

        rerender(
            <PlayerClass2024Majors playerClass={accordionClass} shownMajor="" shownLevel={3} onShowMajor={noop} />
        );
        expect(container.querySelector('.major-card.active')).not.toBeInTheDocument();
        expect(container.querySelectorAll('.card.major-card')).toHaveLength(2);

        rerender(
            <PlayerClass2024Majors playerClass={accordionClass} shownMajor="Path of the Totem Warrior" shownLevel={3} onShowMajor={noop} />
        );
        const activeCards = container.querySelectorAll('.major-card.active');
        expect(activeCards).toHaveLength(1);
        expect(activeCards[0].id).toBe('major-Path of the Totem Warrior');
    });
});

// The ▼/▶ accordion glyph is a screen-only state indicator: print.css hides body .no-print, and
// the glyph must stay out of print output in BOTH expansion states (2026-12-11 print-chrome pass).
describe('PlayerClass2024Majors — print chrome (no-print)', () => {
    const accordionClass = {
        majors: [
            { name: 'Path of the Berserker', features: [], spells: [] },
            { name: 'Path of the Totem Warrior', features: [], spells: [] },
        ],
    };

    it('marks the expansion glyph no-print in both expanded and collapsed states', () => {
        const { container, rerender } = render(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={vi.fn()}
            />
        );
        // Every card header carries a glyph; all must be hidden from print.
        const expandedIcons = container.querySelectorAll('.major-toggle-icon');
        expect(expandedIcons).toHaveLength(2);
        expandedIcons.forEach((icon) => expect(icon).toHaveClass('no-print'));

        // Collapsed: both cards show a glyph, both hidden from print.
        rerender(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor=""
                shownLevel={3}
                onShowMajor={vi.fn()}
            />
        );
        const collapsedIcons = container.querySelectorAll('.major-toggle-icon');
        expect(collapsedIcons).toHaveLength(2);
        collapsedIcons.forEach((icon) => expect(icon).toHaveClass('no-print'));
    });
});