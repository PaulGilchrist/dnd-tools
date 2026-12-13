// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PlayerClass2024Header from './PlayerClass2024Header';
import { scrollIntoView } from '../../../../data/utils';

vi.mock('../../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

describe('PlayerClass2024Header', () => {
    const mockPlayerClass = {
        index: 'fighter',
        name: 'Fighter',
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders the class name on a clickable, keyboard-toggleable header', () => {
        render(
            <PlayerClass2024Header
                playerClass={mockPlayerClass}
                isExpanded={false}
                onToggle={() => {}}
            />
        );

        const header = screen.getByText('Fighter').closest('.card-header');
        expect(header).toBeInTheDocument();
        expect(header).toHaveClass('clickable');
        // The shared cardToggleProps contract must actually be spread onto this
        // header — role/tabIndex/aria are locked at the util level; this pins
        // the wiring (a missing spread would silently drop keyboard a11y).
        expect(header).toHaveAttribute('role', 'button');
        expect(header).toHaveAttribute('tabindex', '0');
        expect(header).toHaveAttribute('aria-expanded', 'false');
    });

    it('toggles on click and on Enter', () => {
        const onToggle = vi.fn();
        render(
            <PlayerClass2024Header
                playerClass={mockPlayerClass}
                isExpanded={false}
                onToggle={onToggle}
            />
        );

        const header = screen.getByText('Fighter').closest('.card-header');
        fireEvent.click(header);
        expect(onToggle).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(header, { key: 'Enter' });
        expect(onToggle).toHaveBeenCalledTimes(2);
    });

    // The header's only logic: scroll the card into view when it expands, and
    // never when collapsed. Lane-level flows are covered by
    // PlayerClasses.deepLink.test.jsx; this pins the component-level contract
    // (including the collapsed negative) with the scroll util mocked.
    it.each([
        { title: 'scrolls to the class index when the header is expanded', isExpanded: true, shouldScroll: true },
        { title: 'does not request a scroll when the header is collapsed', isExpanded: false, shouldScroll: false },
    ])('$title', ({ isExpanded, shouldScroll }) => {
        render(
            <PlayerClass2024Header
                playerClass={mockPlayerClass}
                isExpanded={isExpanded}
                onToggle={() => {}}
            />
        );

        if (shouldScroll) {
            expect(scrollIntoView).toHaveBeenCalledWith('fighter');
        } else {
            expect(scrollIntoView).not.toHaveBeenCalled();
        }
    });
});