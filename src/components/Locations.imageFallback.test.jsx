// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Locations from './Locations';

// Regression (2026-12-12 QA backlog run 41, image-error class): a location
// map image that fails to load used to render as a SILENT broken-image icon
// inside the full-screen .cover-overlay, and the expanded card body's
// print-only .location-print-map img broke silently too (screen-hidden;
// would print as a broken image). The lane now mirrors the MonsterStats
// onError treatment (MonsterStats.imageFallback.test.jsx convention): the
// overlay swaps the failed img for an explicit error message, and a failed
// print-map src is dropped from the DOM so it can never print broken.
// Mutable-state mock mirrors Locations.test.jsx / Locations.dataError.test.jsx.
// Close-UX (Escape/click) and plain render/close contracts are locked in
// Locations.test.jsx / Locations.overlayDialog.test.jsx — not re-proven here
// after a failure; only the failure-specific behavior is.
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

// Shapes mirror public/data/locations.json: waterdeep + neverwinter carry
// map images; balders-gate has none (renders no Image button / print map).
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
        index: 'neverwinter',
        name: 'Neverwinter',
        type: 'city',
        description: '<p>The City of Skilled Hands.</p>',
        book: 'SCAG',
        page: 78,
        image: 'neverwinter-map-player.jpg',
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

describe('Locations — map image load failure fallback', () => {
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

    // ---- Overlay: healthy load is the control for the failure tests ----

    it('healthy load: the overlay shows the map img and no error message', () => {
        const overlay = openWaterdeepOverlay();
        const img = overlay.querySelector('img');
        expect(img).not.toBeNull();
        expect(img).toHaveAttribute('alt', 'Location map');
        // src mirrors the shared locationMapSrc derivation (BASE_URL differs
        // under vitest — toContain, sibling convention).
        expect(img.getAttribute('src')).toContain('images/waterdeep-map-player.jpg');
        // The error fallback stays inert unless onError fires.
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('a failed overlay map is replaced by an explicit error message, never a broken img', () => {
        const overlay = openWaterdeepOverlay();
        fireEvent.error(overlay.querySelector('img'));
        // The silent broken-image icon is gone...
        expect(overlay.querySelector('img')).toBeNull();
        // ...replaced by visible failure feedback inside the overlay
        // (StateMessage error variant — role=alert).
        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Map unavailable');
        expect(alert).toHaveTextContent('The location map image could not be loaded.');
        expect(overlay.contains(alert)).toBe(true);
    });

    it('re-opening after a failure attempts a fresh load (no stale message)', () => {
        const overlay = openWaterdeepOverlay();
        fireEvent.error(overlay.querySelector('img'));
        expect(screen.getByRole('alert')).toBeInTheDocument();

        // Escape closes even in the failure state (close contract itself is
        // locked in Locations.test.jsx for the healthy overlay).
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(document.querySelector('.cover-overlay')).toBeNull();

        // Second open: the img must render again — showImage resets the
        // failure signal so a transient failure can't pre-blank a map that
        // may load now.
        fireEvent.click(screen.getByText('Image'));
        const overlay2 = document.querySelector('.cover-overlay');
        expect(overlay2.querySelector('img')).not.toBeNull();
        expect(overlay2.querySelector('img')).toHaveAttribute('alt', 'Location map');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    // ---- Print-only map: failed src is dropped (src-keyed) ----

    it('a failed print-only map is dropped from the DOM so it can never print broken', () => {
        renderAt('/locations?index=waterdeep');
        const body = document.querySelector('#waterdeep-body');
        const printMap = body.querySelector('img.location-print-map');
        expect(printMap).not.toBeNull();

        fireEvent.error(printMap);

        expect(body.querySelector('img.location-print-map')).toBeNull();
        // Only the map img is dropped — the rest of the card body survives.
        expect(body.textContent).toContain('The City of Splendors.');
    });

    it("a failed print map does not suppress a sibling location's print map (src-keyed)", () => {
        renderAt('/locations?index=waterdeep');
        fireEvent.error(document.querySelector('#waterdeep-body img.location-print-map'));

        // Switch to neverwinter — its map must still render (failedMapSrc is
        // keyed by src, not a single boolean). Expand/collapse mechanics are
        // locked in Locations.test.jsx; here only the keying matters.
        fireEvent.click(screen.getByText('Neverwinter'));
        const body = document.querySelector('#neverwinter-body');
        const map = body.querySelector('img.location-print-map');
        expect(map).not.toBeNull();
        expect(map.getAttribute('src')).toContain('images/neverwinter-map-player.jpg');
    });

    it('after a print-map failure the Image button still opens the overlay with a fresh attempt', () => {
        renderAt('/locations?index=waterdeep');
        fireEvent.error(document.querySelector('#waterdeep-body img.location-print-map'));

        // The two failure signals are independent: the print map is dropped,
        // but the overlay still attempts its own load (it may succeed — or
        // fall back to its own message if it fails again).
        fireEvent.click(screen.getByText('Image'));
        const overlay = document.querySelector('.cover-overlay');
        expect(overlay.querySelector('img')).not.toBeNull();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it("an image-less location gets no Image button (the fallback lane never engages)", () => {
        renderAt('/locations?index=balders-gate');
        // The no-print-map half is locked in Locations.test.jsx
        // ("expanded location WITHOUT an image"); here only the button.
        expect(screen.queryByRole('button', { name: 'Image' })).not.toBeInTheDocument();
    });
});
