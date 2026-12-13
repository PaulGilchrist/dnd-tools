// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerClassFeatures from './PlayerClassFeatures';

vi.mock('../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

import { scrollIntoView } from '../../../data/utils';

describe('PlayerClassFeatures', () => {
    const mockGetPrerequisites = vi.fn().mockReturnValue('Level 1');
    const oneFeature = [{ name: 'Feature 1', description: 'Description 1' }];

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each([
        ['null', null],
        ['empty', []],
    ])('renders nothing when features is %s', (_label, features) => {
        const { container } = render(
            <PlayerClassFeatures
                features={features}
                shownLevel={0}
                getPrerequisites={mockGetPrerequisites}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it('renders heading, each feature name and description, and no Prerequisites label when none given', () => {
        render(
            <PlayerClassFeatures
                features={oneFeature}
                shownLevel={0}
                getPrerequisites={mockGetPrerequisites}
            />
        );
        expect(screen.getByText('Features')).toBeInTheDocument();
        expect(screen.getByText(/Feature 1/)).toBeInTheDocument();
        expect(screen.getByText(/Description 1/)).toBeInTheDocument();
        expect(screen.queryByText(/Prerequisites/)).not.toBeInTheDocument();
    });

    it('shows prerequisites text via getPrerequisites when a feature has prerequisites', () => {
        render(
            <PlayerClassFeatures
                features={[{ ...oneFeature[0], prerequisites: [{ type: 'level' }] }]}
                shownLevel={0}
                getPrerequisites={mockGetPrerequisites}
            />
        );
        expect(screen.getByText(/Prerequisites/)).toBeInTheDocument();
        expect(screen.getByText('Level 1')).toBeInTheDocument();
        expect(mockGetPrerequisites).toHaveBeenCalledWith([{ type: 'level' }]);
    });

    it('scrolls to top on mount when shown is 0, but not when collapsed', () => {
        const { unmount } = render(
            <PlayerClassFeatures features={oneFeature} shownLevel={0} getPrerequisites={mockGetPrerequisites} />
        );
        expect(scrollIntoView).toHaveBeenCalledWith(0);

        vi.mocked(scrollIntoView).mockClear();
        unmount();
        render(
            <PlayerClassFeatures features={oneFeature} shownLevel={1} getPrerequisites={mockGetPrerequisites} />
        );
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('collapses the card body when shownLevel is not 0', () => {
        const { container } = render(
            <PlayerClassFeatures features={oneFeature} shownLevel={1} getPrerequisites={mockGetPrerequisites} />
        );
        expect(container.querySelector('.player-class-features-card-body')).toHaveClass('hidden');
    });

    it('omits the Prerequisites label when getPrerequisites joins the prereqs to an empty string', () => {
        // Gate is the JOINED STRING, not the array length: getPrerequisites maps level-type
        // prereqs to '' (classUtils), so a non-empty prerequisites array can still join to ''.
        // A length-only gate used to dangle the bold "Prerequisites:" label here.
        mockGetPrerequisites.mockReturnValue('');
        render(
            <PlayerClassFeatures
                features={[{ ...oneFeature[0], prerequisites: [{ type: 'level' }] }]}
                shownLevel={0}
                getPrerequisites={mockGetPrerequisites}
            />
        );
        expect(screen.queryByText(/Prerequisites/)).not.toBeInTheDocument();
    });
});
