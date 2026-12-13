// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StrictMode } from 'react';
import { render, screen } from '@testing-library/react';
import PlayerClassLevels from './PlayerClassLevels';
import { scrollIntoView } from '../../../data/utils';

// Contract: this component's effect scrolls to a level row ONLY for user-initiated level
// changes. Regression: bug-classes-deeplink-scroll-override — a cold ?index= deep link mounts
// the card ALREADY expanded at the default level 1, and a mount-time scrollIntoView('level-1')
// raced the lane's deep-link scroll (PlayerClasses.jsx) and landed the page mid-card instead
// of the 61px navbar offset. Renders are wrapped in StrictMode to mirror the app's double
// mount (main.jsx) — a "skip first run" boolean-ref guard would pass an unwrapped test yet
// still scroll on StrictMode's second effect setup.
//
// LevelSelector is mocked (PlayerClass.test.jsx mocks every child the same way); the REAL
// tree including the lane-level scroll contract is locked by PlayerClasses.deepLink.test.jsx.

vi.mock('../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('./LevelSelector', () => ({
    default: () => <div data-testid="level-selector" />,
}));

describe('PlayerClassLevels', () => {
    const mockPlayerClass = {
        index: 'cleric',
        name: 'Cleric',
        class_levels: [
            { level: 1 },
            { level: 2 },
            { level: 3 },
        ],
    };

    const onShowLevel = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    const levelsElement = (shownLevel) => (
        <StrictMode>
            <PlayerClassLevels
                playerClass={mockPlayerClass}
                shownLevel={shownLevel}
                onShowLevel={onShowLevel}
            />
        </StrictMode>
    );

    it.each([
        ['no playerClass', null],
        ['a playerClass without class_levels', {}],
    ])('renders nothing given %s', (_label, playerClass) => {
        const { container } = render(
            <PlayerClassLevels
                playerClass={playerClass}
                shownLevel={1}
                onShowLevel={onShowLevel}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it('does not scroll on mount of an already-expanded card (cold ?index= deep link)', () => {
        const { container } = render(levelsElement(1));

        // Sanity: the component actually rendered (level divs present) — the scroll silence
        // below is not the null-return path.
        expect(container.querySelector('#level-1')).toBeInTheDocument();
        expect(screen.getByTestId('level-selector')).toBeInTheDocument();

        // The regression lock: no scroll may be requested for the deep-link mount — the
        // lane/header deep-link scroll must be the only (last) scroll the page makes.
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('scrolls only for user-initiated level changes — never when toggled back off (0)', () => {
        const { rerender } = render(levelsElement(1));
        expect(scrollIntoView).not.toHaveBeenCalled();

        // User clicks level 3 (the click-to-level-row UX must keep working).
        rerender(levelsElement(3));
        expect(scrollIntoView).toHaveBeenCalledWith('level-3');

        // User collapses the card (shownLevel 0): no scroll for level 0 — the last scroll
        // must remain the user-initiated level-3 one.
        rerender(levelsElement(0));
        expect(scrollIntoView).not.toHaveBeenCalledWith('level-0');
        expect(scrollIntoView).toHaveBeenLastCalledWith('level-3');
    });
});