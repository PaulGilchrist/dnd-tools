import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerClass2024Majors from './PlayerClass2024Majors';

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

    it('returns null when playerClass has no majors', () => {
        const { container } = render(
            <PlayerClass2024Majors
                playerClass={{}}
                shownMajor=""
                onShowMajor={onShowMajor}
                majorFeatures={[]}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it('returns null when majors array is empty', () => {
        const { container } = render(
            <PlayerClass2024Majors
                playerClass={{ majors: [] }}
                shownMajor=""
                onShowMajor={onShowMajor}
                majorFeatures={[]}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it('displays major options heading', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor=""
                onShowMajor={onShowMajor}
                majorFeatures={[]}
            />
        );
        expect(screen.getByText('Major Options')).toBeInTheDocument();
    });

    it('displays all majors', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor=""
                onShowMajor={onShowMajor}
                majorFeatures={[]}
            />
        );
        expect(screen.getByText('Path of the Berserker')).toBeInTheDocument();
        expect(screen.getByText('Path of the Totem Warrior')).toBeInTheDocument();
    });

    it('displays major subtitle', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor=""
                onShowMajor={onShowMajor}
                majorFeatures={[]}
            />
        );
        expect(screen.getByText('Berserker')).toBeInTheDocument();
        expect(screen.getByText('Totem Warrior')).toBeInTheDocument();
    });

    // The component is controlled by `shownMajor` (issue S2): clicking notifies the parent, and the
    // parent decides what is expanded. These tests assert the contract, not internal state.
    it('displays major description when it is the shown major', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={onShowMajor}
            />
        );
        expect(screen.getByText(/A furious warrior/)).toBeInTheDocument();
    });

    it('displays major features when it is the shown major', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={onShowMajor}
            />
        );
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

    it('calls onShowMajor with the major name when a closed major is clicked', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor=""
                onShowMajor={onShowMajor}
            />
        );
        const header = screen.getByText('Path of the Berserker').closest('.card-header');
        header.click();
        expect(onShowMajor).toHaveBeenCalledWith('Path of the Berserker');
    });

    it('calls onShowMajor with an empty string when the shown major is clicked', () => {
        render(
            <PlayerClass2024Majors
                playerClass={mockPlayerClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={onShowMajor}
            />
        );
        const header = screen.getByText('Path of the Berserker').closest('.card-header');
        header.click();
        expect(onShowMajor).toHaveBeenCalledWith('');
    });

    it('renders bonus proficiencies, skill proficiencies and hit points per level', () => {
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
        // NB the label/value separator is `&nbsp;` (U+00A0), so assert on the halves separately.
        expect(document.body.textContent).toContain('Bonus Proficiencies:');
        expect(document.body.textContent).toContain('Medium Armor, Shields');
        expect(document.body.textContent).toContain('Bonus Skill Proficiencies:');
        expect(document.body.textContent).toContain('3');
        expect(document.body.textContent).toContain('Hit Points per Level:');
        expect(document.body.textContent).toContain('+1');
        expect(document.body.textContent).toContain('Skill Proficiencies:');
        expect(document.body.textContent).toContain('Choose 1 from Skill: Deception, Skill: Performance');
        expect(document.body.textContent).toContain('Spellcasting Ability:');
        expect(document.body.textContent).toContain('Charisma');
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

    it('groups Circle of the Land spells by land type', () => {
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

describe('PlayerClass2024Majors — all-zero spellcasting (Q3)', () => {
    it('renders nothing for an all-zero spellcasting block', () => {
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
// paints the expanded header, and spells/races/monsters/locations/class cards all toggle it with
// expansion. The major accordion is CONTROLLED by `shownMajor` (issue S2), so the class rides the
// prop: expanded → the card root carries `card` AND `active`; collapse/swap → removed/exactly-one
// (the MonsterLore accordion-single-expansion assertion pattern).
describe('PlayerClass2024Majors — .active expansion convention', () => {
    const accordionClass = {
        majors: [
            { name: 'Path of the Berserker', features: [], spells: [] },
            { name: 'Path of the Totem Warrior', features: [], spells: [] },
        ],
    };
    const noop = vi.fn();

    it('the expanded major card carries both card and active classes', () => {
        const { container } = render(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={noop}
            />
        );
        const activeCard = container.querySelector('.card.major-card.active');
        expect(activeCard).toBeInTheDocument();
        expect(activeCard).toHaveClass('card', 'major-card', 'active');
        expect(activeCard.id).toBe('major-Path of the Berserker');
        expect(container.querySelectorAll('.major-card.active')).toHaveLength(1);
        // The collapsed sibling stays without .active.
        expect(container.querySelectorAll('.card.major-card')).toHaveLength(2);
    });

    it('collapse removes the active class', () => {
        const { container, rerender } = render(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={noop}
            />
        );
        expect(container.querySelectorAll('.major-card.active')).toHaveLength(1);

        rerender(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor=""
                shownLevel={3}
                onShowMajor={noop}
            />
        );
        expect(container.querySelector('.major-card.active')).not.toBeInTheDocument();
        // Both card roots still render, just unexpanded.
        expect(container.querySelectorAll('.card.major-card')).toHaveLength(2);
    });

    it('accordion swap leaves exactly one active card — the newly shown major', () => {
        const { container, rerender } = render(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={noop}
            />
        );
        expect(container.querySelectorAll('.major-card.active')).toHaveLength(1);

        rerender(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor="Path of the Totem Warrior"
                shownLevel={3}
                onShowMajor={noop}
            />
        );
        const activeCards = container.querySelectorAll('.major-card.active');
        expect(activeCards).toHaveLength(1);
        expect(activeCards[0].id).toBe('major-Path of the Totem Warrior');
        expect(activeCards[0]).toHaveClass('card', 'major-card', 'active');
    });
});

// The ▼/▶ accordion glyph is a screen-only state indicator: an expanded 2024 class card
// used to print static arrows (classes-2024-sorcerer-major-lvl3.pdf p4/p5, run-33 audit)
// while every other lane prints zero glyphs. The no-print utility class
// (print.css: body .no-print { display: none }) is the lock — it outranks the
// .major-toggle-icon rule in Trait.css without !important. Locked in BOTH expansion
// states: the glyph renders in either state, so both must stay out of print output.
describe('PlayerClass2024Majors — print chrome (no-print)', () => {
    const accordionClass = {
        majors: [
            { name: 'Path of the Berserker', features: [], spells: [] },
            { name: 'Path of the Totem Warrior', features: [], spells: [] },
        ],
    };
    const noop = vi.fn();

    it('marks the expanded major glyph no-print so ▼ stays out of print output', () => {
        const { container } = render(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor="Path of the Berserker"
                shownLevel={3}
                onShowMajor={noop}
            />
        );
        const expandedIcon = container.querySelector('.major-toggle-icon');
        expect(expandedIcon).toBeInTheDocument();
        expect(expandedIcon).toHaveClass('toggle-icon', 'major-toggle-icon', 'no-print');
        expect(expandedIcon.textContent).toBe('▼');
    });

    it('marks the collapsed major glyph no-print so ▶ stays out of print output', () => {
        const { container } = render(
            <PlayerClass2024Majors
                playerClass={accordionClass}
                shownMajor=""
                shownLevel={3}
                onShowMajor={noop}
            />
        );
        const collapsedIcons = container.querySelectorAll('.major-toggle-icon');
        expect(collapsedIcons).toHaveLength(2);
        collapsedIcons.forEach((icon) => {
            expect(icon).toHaveClass('no-print');
            expect(icon.textContent).toBe('▶');
        });
    });
});
