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
// locks (monster-image side: MonsterCard.test.jsx). Mutable-state mock mirrors
// the sibling Locations test files.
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

    it('renders dialog semantics carrying the location name', () => {
        const overlay = openWaterdeepOverlay();
        expect(overlay).toHaveAttribute('role', 'dialog');
        expect(overlay).toHaveAttribute('aria-modal', 'true');
        // The entity name — the same source the print-map alt uses — not the
        // overlay img's generic "Location map" alt.
        expect(overlay).toHaveAttribute('aria-label', 'Waterdeep');
    });

    it('contains a focusable close button and moves focus INTO the overlay on open', () => {
        const overlay = openWaterdeepOverlay();
        const closeButton = overlay.querySelector('.cover-overlay-close');
        expect(closeButton).not.toBeNull();
        expect(closeButton).toHaveAttribute('aria-label', 'Close');
        // Focus landed inside — activeElement is not BODY while open.
        expect(document.activeElement).toBe(closeButton);
        expect(document.activeElement).not.toBe(document.body);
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

    it('the close button dismisses the overlay, leaving the card expanded', () => {
        const overlay = openWaterdeepOverlay();
        fireEvent.click(overlay.querySelector('.cover-overlay-close'));
        expect(document.querySelector('.cover-overlay')).toBeNull();
        // Lane state untouched (same contract as the sibling close tests):
        // overlay close is orthogonal to the URL-driven card state.
        const activeCard = document.querySelector('.card.active');
        expect(activeCard).not.toBeNull();
        expect(activeCard.id).toBe('waterdeep');
    });

    it('closing returns focus to the Image button that opened the overlay', () => {
        renderAt('/locations?index=waterdeep');
        const imageButton = screen.getByRole('button', { name: 'Image' });
        fireEvent.click(imageButton);
        expect(document.querySelector('.cover-overlay')).not.toBeNull();

        // Escape path: focus returns to the opener...
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(document.querySelector('.cover-overlay')).toBeNull();
        expect(document.activeElement).toBe(imageButton);

        // ...and so does the close-button path (reopen first).
        fireEvent.click(imageButton);
        fireEvent.click(document.querySelector('.cover-overlay-close'));
        expect(document.querySelector('.cover-overlay')).toBeNull();
        expect(document.activeElement).toBe(imageButton);
    });

    it('the error state keeps the dialog semantics and the close button focused', () => {
        const overlay = openWaterdeepOverlay();
        fireEvent.error(overlay.querySelector('img'));
        // The failed-map message swaps in, but the close button lives outside
        // the img/error swap — dialog contract + focus stay intact.
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(overlay).toHaveAttribute('role', 'dialog');
        expect(overlay).toHaveAttribute('aria-modal', 'true');
        expect(document.activeElement).toBe(overlay.querySelector('.cover-overlay-close'));
        // Escape still closes the error state and returns focus.
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(document.querySelector('.cover-overlay')).toBeNull();
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Image' }));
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