import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FilterShareRow from './FilterShareRow';

// The share row extracted from the spells lane's .spell-share row (Plan 03
// item 6) for share-affordance parity across the filter lanes (2026-12-12
// run 51). The spells-specific copy-feedback contract (status clearing on
// denied retries, 2s auto-clear) is locked by Spells.test.jsx +
// useCopyLink.test.js through this component; what this file locks is the
// COMPONENT contract itself: the lane-agnostic toParams serializer drives
// the copied URL, and the row stays no-print.
const writeText = vi.fn();
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

// Mirrors the Spells.test.jsx jsdom recipe: control navigator.clipboard via
// defineProperty and restore the ambient descriptor afterwards.
const setClipboard = (value) => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
};

// A lane-style serializer (mirrors a laneFilterUrl handler's filterToParams):
// name first, bookmarked last — the shared share-URL shape.
const toParams = (filter) => new URLSearchParams({
    name: filter.name,
    category: filter.category,
    bookmarked: filter.bookmarked
}).toString();

const filter = { name: 'longsword', category: 'Weapon', bookmarked: 'All' };

describe('FilterShareRow', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        writeText.mockReset();
        setClipboard({ writeText });
    });

    afterEach(() => {
        // Restore the ambient jsdom clipboard value so tests stay independent
        if (clipboardDescriptor) {
            Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
        } else {
            delete navigator.clipboard;
        }
    });

    it('copies the shareable URL built by the lane toParams serializer', async () => {
        writeText.mockResolvedValue(undefined);

        render(<FilterShareRow filter={filter} toParams={toParams} />);
        fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

        expect(writeText).toHaveBeenCalledWith(
            `${window.location.origin}${window.location.pathname}?name=longsword&category=Weapon&bookmarked=All`
        );
        expect(await screen.findByRole('status')).toHaveTextContent('Link copied');
    });

    it('shows the manual-copy fallback with the URL when the clipboard write rejects', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        writeText.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));

        render(<FilterShareRow filter={filter} toParams={toParams} />);
        fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

        expect(await screen.findByText(/Couldn't copy the link/)).toHaveAttribute('role', 'status');
        const input = screen.getByLabelText('Link to copy manually');
        expect(input).toHaveAttribute('readonly');
        expect(input.value).toContain('name=longsword');
        warn.mockRestore();
    });

    // Regression (spells lane, 2026-12-09 run 2): the share row is interactive
    // chrome that used to leak into print output — the no-print utility class
    // (print.css: body .no-print { display: none }) is the lock. Every lane
    // now renders it through this component, so the lock moves with it.
    it('marks the share row no-print so interactive chrome stays out of print output', () => {
        const { container } = render(<FilterShareRow filter={filter} toParams={toParams} />);

        expect(container.querySelector('.filter-share')).toHaveClass('no-print');
    });
});