// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PlayerClass2024LevelProgression from './PlayerClass2024LevelProgression';

// Each renderer stub renders a unique observable testid, so tests can assert WHICH
// renderers the component mounted (major gating and the one-class-info rule).
vi.mock('./ClassLevelRenderers', async () => {
    const React = await import('react');
    const stub = (name) => {
        const Renderer = () =>
            React.createElement('div', { 'data-testid': `renderer-${name}` }, name);
        Renderer.displayName = name;
        return Renderer;
    };
    return {
        Feats2024: stub('Feats2024'),
        ExtraAttacks: stub('ExtraAttacks'),
        EnergyInfo: stub('EnergyInfo'),
        SpellcastingInfo: stub('SpellcastingInfo'),
        ClassSpecificInfo: stub('ClassSpecificInfo'),
        BarbarianInfo: stub('BarbarianInfo'),
        BardicInfo: stub('BardicInfo'),
        ChannelDivinity: stub('ChannelDivinity'),
        DruidInfo: stub('DruidInfo'),
        FighterInfo: stub('FighterInfo'),
        MonkInfo: stub('MonkInfo'),
        RangerInfo: stub('RangerInfo'),
        RogueInfo: stub('RogueInfo'),
        SorcererInfo: stub('SorcererInfo'),
        WarlockInfo: stub('WarlockInfo'),
    };
});

const OTHER_CLASS_RENDERERS = [
    'BarbarianInfo',
    'BardicInfo',
    'ChannelDivinity',
    'DruidInfo',
    'MonkInfo',
    'RangerInfo',
    'RogueInfo',
    'SorcererInfo',
    'WarlockInfo',
];

describe('PlayerClass2024LevelProgression', () => {
    const onShowLevel = vi.fn();

    const mockPlayerClass = {
        class_levels: [
            { level: 1, features: [{ name: 'Feature 1', level: 1 }], proficiency_bonus: 2 },
            { level: 2, features: [{ name: 'Feature 2', level: 2 }], proficiency_bonus: 2 },
            { level: 3, features: [{ name: 'Feature 3', level: 3 }], proficiency_bonus: 2 },
        ],
    };

    const gatedClass = {
        index: 'fighter',
        class_levels: [
            {
                level: 1,
                proficiency_bonus: 2,
                features: [],
                energy: { required_major: 'Psi Warrior', energy_die_num: 6, energy_die_type: 6 },
                spellcasting: { required_major: 'Draconic' },
            },
        ],
    };

    it('renders nothing when the class has no class_levels', () => {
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

    it('renders a heading, a button per level, and accumulates features up to the shown level', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={mockPlayerClass}
                shownLevel={2}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        expect(screen.getByText('Level Progression')).toBeInTheDocument();
        expect(screen.getByText('1')).toBeInTheDocument();
        expect(screen.getByText('2')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
        expect(screen.getByText('Proficiency:')).toBeInTheDocument();
        expect(screen.getByText(/Level 1: Feature 1/)).toBeInTheDocument();
        expect(screen.getByText(/Level 2: Feature 2/)).toBeInTheDocument();
        // Features from levels above the shown level must not leak in.
        expect(screen.queryByText(/Feature 3/)).not.toBeInTheDocument();
    });

    it('calls onShowLevel with the clicked level', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={mockPlayerClass}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        fireEvent.click(screen.getByText('2'));
        expect(onShowLevel).toHaveBeenCalledWith(2);
    });

    it('marks only the shown level as selected', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={mockPlayerClass}
                shownLevel={2}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        expect(screen.getByText('2')).toHaveClass('btn-primary');
        expect(screen.getByText('1')).toHaveClass('btn-outline-secondary');
    });

    it('gates energy and spellcasting behind their required major', () => {
        const { container, rerender } = render(
            <PlayerClass2024LevelProgression
                playerClass={gatedClass}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        // Gate closed: neither renderer mounts; each gated field names the major it needs.
        expect(screen.queryByTestId('renderer-EnergyInfo')).not.toBeInTheDocument();
        expect(screen.queryByTestId('renderer-SpellcastingInfo')).not.toBeInTheDocument();
        expect(screen.getAllByText('Requires:')).toHaveLength(2);
        expect(container.textContent).toContain('Psi Warrior');
        expect(container.textContent).toContain('Draconic');

        // Only the energy major is selected: energy opens, spellcasting stays gated.
        rerender(
            <PlayerClass2024LevelProgression
                playerClass={gatedClass}
                shownLevel={1}
                shownMajor="Psi Warrior"
                onShowLevel={onShowLevel}
            />
        );
        expect(screen.getByTestId('renderer-EnergyInfo')).toBeInTheDocument();
        expect(screen.queryByTestId('renderer-SpellcastingInfo')).not.toBeInTheDocument();
        expect(screen.getAllByText('Requires:')).toHaveLength(1);
    });

    it('renders exactly one class info block (bug B23 regression)', () => {
        render(
            <PlayerClass2024LevelProgression
                playerClass={{
                    index: 'fighter',
                    class_levels: [{ level: 1, proficiency_bonus: 2, features: [] }],
                }}
                shownLevel={1}
                shownMajor=""
                onShowLevel={onShowLevel}
            />
        );
        expect(screen.getByTestId('renderer-FighterInfo')).toBeInTheDocument();
        OTHER_CLASS_RENDERERS.forEach((renderer) => {
            expect(screen.queryByTestId(`renderer-${renderer}`)).not.toBeInTheDocument();
        });
    });
});