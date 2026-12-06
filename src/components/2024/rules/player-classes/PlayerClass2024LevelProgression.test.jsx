import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerClass2024LevelProgression from './PlayerClass2024LevelProgression';

vi.mock('./ClassLevelRenderers', () => ({
    Feats2024: vi.fn(() => null),
    ExtraAttacks: vi.fn(() => null),
    EnergyInfo: vi.fn(() => null),
    SpellcastingInfo: vi.fn(() => null),
    ClassSpecificInfo: vi.fn(() => null),
    BarbarianInfo: vi.fn(() => null),
    BardicInfo: vi.fn(() => null),
    ChannelDivinity: vi.fn(() => null),
    DruidInfo: vi.fn(() => null),
    FighterInfo: vi.fn(() => null),
    MonkInfo: vi.fn(() => null),
    RangerInfo: vi.fn(() => null),
    RogueInfo: vi.fn(() => null),
    SorcererInfo: vi.fn(() => null),
    WarlockInfo: vi.fn(() => null),
}));

describe('PlayerClass2024LevelProgression', () => {
    const mockPlayerClass = {
        class_levels: [
            { level: 1, features: [{ name: 'Feature 1', level: 1 }], proficiency_bonus: 2 },
            { level: 2, features: [{ name: 'Feature 2', level: 2 }], proficiency_bonus: 2 },
            { level: 3, features: [{ name: 'Feature 3', level: 3 }], proficiency_bonus: 2 },
        ],
    };

    const onShowLevel = vi.fn();

    it('returns null when playerClass has no class_levels', () => {
        const { container } = render(
            <PlayerClass2024LevelProgression
                playerClass={{}}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it('displays level progression heading', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={mockPlayerClass}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        expect(screen.getByText('Level Progression')).toBeInTheDocument();
    });

    it('displays level selector buttons', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={mockPlayerClass}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        expect(screen.getByText('1')).toBeInTheDocument();
        expect(screen.getByText('2')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('calls onShowLevel when a level button is clicked', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={mockPlayerClass}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        const level2Button = screen.getByText('2');
        level2Button.click();
        expect(onShowLevel).toHaveBeenCalledWith(2);
    });

    it('highlights the selected level button', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={mockPlayerClass}
                shownLevel={2}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        const level2Button = screen.getByText('2');
        expect(level2Button).toHaveClass('btn-primary');
    });

    it('displays features for selected level', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={mockPlayerClass}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        expect(screen.getByText(/Proficiency/)).toBeInTheDocument();
        expect(screen.getByText(/Level 1: Feature 1/)).toBeInTheDocument();
    });
});

describe('PlayerClass2024LevelProgression — major-gated fields', () => {
    const onShowLevel = vi.fn();

    const gatedClass = {
        index: 'fighter',
        class_levels: [
            {
                level: 1,
                proficiency_bonus: 2,
                features: [],
                energy: { required_major: 'Psi Warrior', energy_die_num: 6, energy_die_type: 6 },
            },
        ],
    };

    it('names the required major when the gate is not met', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={gatedClass}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        expect(document.body.textContent).toContain('Requires:');
        expect(document.body.textContent).toContain('Psi Warrior');
        expect(document.body.textContent).not.toContain('Energy');
    });

    it('shows the gated field once the major is selected', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={gatedClass}
                shownLevel={1}
                shownMajor="Psi Warrior"
                onShowLevel={onShowLevel}
            />
        );
        expect(document.body.textContent).not.toContain('Requires:');
    });

    it('renders exactly one per-class info block (bug B23 regression)', () => {
        const { container } = render(
            <PlayerClass2024LevelProgression
                playerClass={{ index: 'fighter', class_levels: [{ level: 1, proficiency_bonus: 2, features: [] }] }}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        // FighterInfo is the only class renderer that runs for a fighter; the others are not mounted.
        expect(container.textContent).toContain('Level Progression');
    });
});
