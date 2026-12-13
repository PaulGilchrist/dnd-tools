// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PlayerClass from './PlayerClass';

// The container's job is wiring, not content: each child has its own test file
// (and the lane's expandSync suite drives the REAL tree end-to-end for the expand
// prop sync effect and toggle wiring), so children are mocked here as testid
// markers. The hook mock seeds isExpanded from the expand argument the component
// passes (expand ? 1 : 0) — mirroring the real hook's cold-mount initializer.
vi.mock('../../../hooks/usePlayerClassLogic', () => ({
    usePlayerClassLogic: vi.fn((playerClass, seed = 0) => ({
        isExpanded: seed > 0,
        setIsExpanded: vi.fn(),
        shownLevel: 0,
        getNameString: vi.fn(() => 'Strength, Dexterity'),
        getPrerequisites: vi.fn(() => 'Prerequisite: None'),
        getSpells: vi.fn(() => []),
        toggleDetails: vi.fn(),
        showLevel: vi.fn(),
        classFeatures: [],
        subclassFeatures: [],
    })),
}));

vi.mock('./PlayerClassHeader', () => ({
    // Mirrors the real header's cardToggleProps contract inline (vi.mock factories
    // can't reference test-file imports) so unit tests can fire the click and
    // keyboard paths at this boundary.
    default: ({ playerClass, isExpanded, onToggle }) => (
        <div
            data-testid="player-class-header"
            role="button"
            tabIndex={0}
            aria-expanded={isExpanded}
            onClick={onToggle}
            onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onToggle(event);
                }
            }}
        >
            <span>{playerClass?.name}</span>
        </div>
    ),
}));

vi.mock('./PlayerClassBasicInfo', () => ({
    default: () => <div data-testid="basic-info"></div>,
}));

vi.mock('./PlayerClassFeatures', () => ({
    default: () => <div data-testid="features"></div>,
}));

vi.mock('./PlayerClassLevels', () => ({
    default: () => <div data-testid="levels"></div>,
}));

vi.mock('./PlayerClassSubclasses', () => ({
    default: () => <div data-testid="subclasses"></div>,
}));

describe('PlayerClass', () => {
    // Field names mirror the live 5e data shape (see PlayerClassBasicInfo.jsx).
    const fighter = {
        index: 'fighter',
        name: 'Fighter',
        hit_die: 'd10',
        proficiencies: ['All armor', 'All weapons'],
        spellcasting_ability: null,
        features: [{ name: 'Fighting Style' }],
        class_levels: [{ level: 1, features: [{ name: 'Fighting Style', type: 'class_feature' }] }],
        subclasses: [{ name: 'Champion', features: [] }],
        book: 'PHB',
        page: 70,
    };

    it('renders nothing when playerClass is missing', () => {
        const { container } = render(<PlayerClass playerClass={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders only the header while collapsed, tagged with the class index', () => {
        const { container } = render(<PlayerClass playerClass={fighter} expand={false} />);
        expect(screen.getByTestId('player-class-header')).toBeInTheDocument();
        expect(screen.getByText('Fighter')).toBeInTheDocument();
        // The DOM id is the deep-link anchor (PlayerClasses.deepLink.test.jsx).
        expect(container.firstChild).toHaveAttribute('id', 'fighter');
        expect(container.firstChild).not.toHaveClass('active');
        expect(screen.queryByTestId('basic-info')).not.toBeInTheDocument();
        expect(screen.queryByTestId('features')).not.toBeInTheDocument();
        expect(screen.queryByTestId('levels')).not.toBeInTheDocument();
        expect(screen.queryByTestId('subclasses')).not.toBeInTheDocument();
    });

    it('renders every populated section when expanded', () => {
        const { container } = render(<PlayerClass playerClass={fighter} expand={true} />);
        expect(container.firstChild).toHaveClass('active');
        expect(screen.getByTestId('basic-info')).toBeInTheDocument();
        expect(screen.getByTestId('features')).toBeInTheDocument();
        expect(screen.getByTestId('levels')).toBeInTheDocument();
        expect(screen.getByTestId('subclasses')).toBeInTheDocument();
        expect(screen.getByText('PHB (page 70)')).toBeInTheDocument();
    });

    it('omits the features section when the class has no class features', () => {
        render(<PlayerClass playerClass={{ ...fighter, features: [] }} expand={true} />);
        expect(screen.queryByTestId('features')).not.toBeInTheDocument();
        expect(screen.getByTestId('levels')).toBeInTheDocument();
    });

    // Regression (F8 class, 2026-12-13 wave 1): onExpand is optional — the parent
    // notification must never throw when the prop is omitted. PlayerClass is
    // semi-controlled (hook-local isExpanded + prop-sync effect; the hook's
    // toggleDetails flip is covered against the real tree by the expandSync lane
    // suite), so with the prop omitted both header toggle paths (mouse click and
    // the keyboard contract the header mock mirrors inline) must not throw and
    // expansion stays parent-driven — the card remains collapsed. Pre-fix this
    // threw TypeError: onExpand is not a function from handleToggle.
    it('does not throw on click or keyboard with no onExpand prop; card stays collapsed', () => {
        render(<PlayerClass playerClass={fighter} expand={false} />);
        const toggle = screen.getByTestId('player-class-header');

        expect(() => fireEvent.click(toggle)).not.toThrow();
        expect(screen.queryByTestId('basic-info')).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
        expect(screen.queryByTestId('basic-info')).not.toBeInTheDocument();
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });
});