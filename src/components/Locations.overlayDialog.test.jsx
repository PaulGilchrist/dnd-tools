// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Locations from './Locations';

// Dialog semantics + focus management (run-48 backlog fix): the map overlay is
// modal-like (fixed full viewport, click/Escape-close) but pre-fix carried no
// dialog contract — no role/aria-modal/aria-label, zero focusables inside,
// document.activeElement stayed BODY on open, and Tab moved focus to page
// content BEHIND the overlay. The shared useOverlayDialog hook supplies the
// contract (src/hooks/useOverlayDialog.js); these are the Locations consumer
// locks (monster-image side: MonsterCard.test.jsx). Open/close mechanics,
// Escape/click-close vs lane state, and the img-error fallback itself live in
// Locations.test.jsx / Locations.imageFallback.test.jsx — not re-proven here.
const useLocationsState = { data: [], loading: false };

vi.mock('../data/dataService', () => ({
    useLocations: vi.fn(() => useLocationsState),
}));

vi.mock('../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// Shapes mirror public/data/locations.json: waterdeep carries a map image
// (Image button + overlay); balders-gate has none.
const mockLocations = [
    {
        index: 'waterdeep',
        name: 'Waterdeep',
        type: 'city',
        description: '<p>The City of Splendors.</p>',
        book: 'SCAG',
        page: 45,
        image: 'waterdeep-map-player.jpg',
    },
    {
        index: 'balders-gate',
        name: "Balder's Gate",
        type: 'city',
        description: '<p>A high cliff fortress city.</p>',
        book: 'SCAG',
        page: 12,
    },
];

describe('Locations — cover overlay dialog semantics', () => {
    beforeEach(() => {
        useLocationsState.data = mockLocations;
        useLocationsState.loading = false;
        vi.clearAllMocks();
    });

    const renderAt = (path) =>
        render(
            <MemoryRouter initialEntries={[path]}>
                <Locations />
            </MemoryRouter>
        );

    // Expands waterdeep (?index= deep link) and opens the overlay via the
    // Image button; returns the overlay element.
    const openWaterdeepOverlay = () => {
        renderAt('/locations?index=waterdeep');
        fireEvent.click(screen.getByText('Image'));
        const overlay = document.querySelector('.cover-overlay');
        expect(overlay).not.toBeNull();
        return overlay;
    };

    it('opens with dialog semantics, a focusable close button, and focus moved INTO the overlay', () => {
        const overlay = openWaterdeepOverlay();
        expect(overlay).toHaveAttribute('role', 'dialog');
        expect(overlay).toHaveAttribute('aria-modal', 'true');
        // The entity name — the same source the print-map alt uses — not the
        // overlay img's generic "Location map" alt.
        expect(overlay).toHaveAttribute('aria-label', 'Waterdeep');
        // The close button is the overlay's only focusable...
        const closeButton = overlay.querySelector('.cover-overlay-close');
        expect(closeButton).toHaveAttribute('aria-label', 'Close');
        // ...and focus landed on it — activeElement is never BODY while open.
        expect(document.activeElement).toBe(closeButton);
    });

    it('Tab wraps inside the overlay — focus never reaches content behind it', () => {
        const overlay = openWaterdeepOverlay();
        const closeButton = overlay.querySelector('.cover-overlay-close');
        const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        // act()-wrapped raw dispatch — the repo convention for keyboard
        // contracts (React 19 does not flush state updates outside act).
        act(() => {
            closeButton.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(closeButton);
        expect(overlay.contains(document.activeElement)).toBe(true);
    });

    it('both close paths dismiss the overlay, leave the card expanded, and return focus to the opener', () => {
        renderAt('/locations?index=waterdeep');
        const imageButton = screen.getByRole('button', { name: 'Image' });
        fireEvent.click(imageButton);
        expect(document.querySelector('.cover-overlay')).not.toBeNull();

        // Close-button path: overlay gone, lane state untouched (overlay close
        // is orthogonal to the URL-driven card state)...
        fireEvent.click(document.querySelector('.cover-overlay-close'));
        expect(document.querySelector('.cover-overlay')).toBeNull();
        const activeCard = document.querySelector('.card.active');
        expect(activeCard).not.toBeNull();
        expect(activeCard.id).toBe('waterdeep');
        // ...and focus returned to the opener.
        expect(document.activeElement).toBe(imageButton);

        // Escape path (reopen first): same dismiss contract.
        fireEvent.click(imageButton);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(document.querySelector('.cover-overlay')).toBeNull();
        expect(document.activeElement).toBe(imageButton);
    });

    it('the dialog contract and close-button focus survive the img-error swap', () => {
        const overlay = openWaterdeepOverlay();
        fireEvent.error(overlay.querySelector('img'));
        // The failed-map message swaps in (message itself is locked in
        // Locations.imageFallback.test.jsx), but the close button lives OUTSIDE
        // the img/error swap — dialog contract + focus stay intact.
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(overlay).toHaveAttribute('role', 'dialog');
        expect(overlay).toHaveAttribute('aria-modal', 'true');
        expect(document.activeElement).toBe(overlay.querySelector('.cover-overlay-close'));
    });

    it('close is a no-throw when the opener unmounted while the overlay was open', () => {
        renderAt('/locations?index=waterdeep');
        fireEvent.click(screen.getByText('Image'));
        expect(document.querySelector('.cover-overlay')).not.toBeNull();

        // Collapse waterdeep under the open overlay (the back-button
        // scenario): the Image button leaves the DOM — dismiss must skip the
        // focus return instead of throwing.
        fireEvent.click(screen.getByText('Waterdeep'));
        expect(screen.queryByRole('button', { name: 'Image' })).not.toBeInTheDocument();

        expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow();
        expect(document.querySelector('.cover-overlay')).toBeNull();
    });
});