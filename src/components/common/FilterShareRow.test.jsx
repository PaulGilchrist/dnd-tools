// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FilterShareRow from './FilterShareRow';

// The share row extracted from the spells lane's .spell-share row (Plan 03
// item 6) for share-affordance parity across the filter lanes. The copy
// SUCCESS contract — writeText receives origin+pathname+?params and the
// "Link copied" status renders — is locked through the REAL lane serializers
// by the monsters / magic-items / equipment share-URL tests; the spells lane
// locks the status render and the fallback's clear-on-later-success in
// Spells.test.jsx, with the copied-URL build pinned at the hook level. The
// status state machine is locked by useCopyLink.test.js — including the
// denied-retry "never both statuses" regression, which lives SOLELY there.
// What remains HERE is the component's own two locks: the manual-copy
// fallback renders the EXACT share URL built from the lane's toParams prop,
// and the row stays no-print.
const writeText = vi.fn();
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

// Mirrors the Spells.test.jsx jsdom recipe: control navigator.clipboard via
// defineProperty and restore the ambient descriptor afterwards.
const setClipboard = (value) => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
};

// A lane-style serializer (mirrors a laneFilterUrl handler's filterToParams).
const toParams = (filter) => new URLSearchParams({
    name: filter.name,
    category: filter.category,
    bookmarked: filter.bookmarked
}).toString();

const filter = { name: 'longsword', category: 'Weapon', bookmarked: 'All' };
const shareUrl = `${window.location.origin}${window.location.pathname}?name=longsword&category=Weapon&bookmarked=All`;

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

    it('offers the exact share URL as a readonly manual-copy fallback when the clipboard write rejects', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        writeText.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));

        render(<FilterShareRow filter={filter} toParams={toParams} />);
        fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

        expect(await screen.findByText(/Couldn't copy the link/)).toHaveAttribute('role', 'status');
        const input = screen.getByLabelText('Link to copy manually');
        expect(input).toHaveAttribute('readonly');
        // The fallback shows the same URL the success path would have copied —
        // built from the lane's toParams prop, never a hardcoded string.
        expect(input).toHaveValue(shareUrl);
        warn.mockRestore();
    });

    // Regression (spells lane, 2026-12-09 run 2): the share row is interactive
    // chrome that used to leak into print output — the no-print utility class
    // (print.css: body .no-print { display: none }) is the lock. Every lane
    // now renders it through this component, so the lock moves with it.
    it('marks the share row no-print so interactive chrome stays out of print output', () => {
        const { container } = render(<FilterShareRow filter={filter} toParams={toParams} />);

        expect(container.firstElementChild).toHaveClass('filter-share', 'no-print');
    });
});