import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StrictMode } from 'react';
import { render, screen } from '@testing-library/react';
import PlayerClassLevels from './PlayerClassLevels';
import { scrollIntoView } from '../../../data/utils';

// Regression: bug-classes-deeplink-scroll-override — a cold ?index= deep link mounts the card
// ALREADY expanded at the default level 1, and this component's effect fired
// scrollIntoView('level-1') on that first mount. As the last smooth scrollTo to run it beat the
// lane's deep-link scroll (PlayerClasses.jsx) and landed the page mid-card (rect.top ≈ -275)
// instead of the app-wide 61px navbar offset. The effect is now gated to USER-initiated level
// changes; renders are wrapped in StrictMode to mirror the app's double-mount (main.jsx), which
// is what interleaved the competing scrolls — a "skip first run" boolean-ref guard would pass an
// unwrapped test yet still scroll on StrictMode's second effect setup.
//
// LevelSelector is mocked (PlayerClass.test.jsx mocks every child the same way): its own
// scrollIntoView effect targets a bare level number — an id no element carries — so it records
// calls here that are production no-ops. The REAL tree (LevelSelector included) is covered by
// PlayerClasses.deepLink.test.jsx, which locks that no level-row scroll is ever requested.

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

    it('scrolls to the level row when the user changes the shown level', () => {
        const { rerender } = render(levelsElement(1));
        expect(scrollIntoView).not.toHaveBeenCalled();

        // User clicks level 3 (the click-to-level-row UX must keep working).
        rerender(levelsElement(3));

        expect(scrollIntoView).toHaveBeenCalledWith('level-3');
    });

    it('does not scroll when the shown level is toggled off (0)', () => {
        const { rerender } = render(levelsElement(1));

        rerender(levelsElement(3));
        expect(scrollIntoView).toHaveBeenLastCalledWith('level-3');

        rerender(levelsElement(0));

        expect(scrollIntoView).not.toHaveBeenCalledWith('level-0');
        expect(scrollIntoView).toHaveBeenLastCalledWith('level-3');
    });

    it('does not scroll on remount with the same shown level (collapse / re-expand)', () => {
        const { unmount } = render(levelsElement(1));
        unmount();
        vi.clearAllMocks();

        // Re-expanding the card remounts this component at whatever level was last shown —
        // the expand itself must scroll to the CARD (lane/header effects), not the level row.
        render(levelsElement(3));

        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});