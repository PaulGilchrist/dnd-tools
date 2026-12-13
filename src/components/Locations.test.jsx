// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Locations from './Locations';
import { scrollIntoView } from '../data/utils';

// Mutable-state hook mock — same shape shared with the sibling
// Locations.dataError / Locations.imageFallback / Locations.overlayDialog
// test files. Only data/loading are needed here; the error/retry lane is
// locked in Locations.dataError.test.jsx.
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

// Minimal renderable location shapes (indices mirror public/data/locations.json):
// neverwinter carries a map image; balders-gate and waterdeep have none.
const mockLocations = [
  {
    index: 'balders-gate',
    name: "Balder's Gate",
    type: 'city',
    description: '<p>A high cliff fortress city.</p>',
    book: 'SCAG',
    page: 12,
  },
  {
    index: 'waterdeep',
    name: 'Waterdeep',
    type: 'city',
    description: '<p>The City of Splendors.</p>',
    book: 'SCAG',
    page: 45,
  },
  {
    index: 'neverwinter',
    name: 'Neverwinter',
    type: 'city',
    description: '<p>The City of Skilled Hands.</p>',
    book: 'SCAG',
    page: 78,
    image: 'neverwinter-map.jpg',
  },
];

// Reads the router's current search string so tests can assert directly that
// closing the overlay leaves the deep-link URL untouched (acceptance
// criterion 1: "URL unchanged").
const SearchProbe = () => {
  const { search } = useLocation();
  return <span data-testid="url-probe">{search}</span>;
};

const renderWithRouter = (component, initialEntries) =>
  render(<MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>);

// File-level reset so each describe's tests start from a clean hook state
// (the loading test mutates `loading`; sibling describes must not inherit it).
beforeEach(() => {
  useLocationsState.data = [];
  useLocationsState.loading = false;
  vi.clearAllMocks();
});

describe('Locations', () => {
  it('shows loading message when loading', () => {
    useLocationsState.loading = true;
    renderWithRouter(<Locations />);
    expect(screen.getByText('Loading locations...')).toBeInTheDocument();
  });

  // Regression lock (docs/test-setup-playbook.md): the list wrapper and the
  // inner card used to share id=<index> (duplicate nested DOM ids — invalid
  // HTML; the same class d83b305 cleaned in spells/monsters/equipment). Only
  // the card carries the id now, so each index must appear exactly once —
  // re-adding a wrapper id flips the count to 2 and fails. (The sibling
  // scroll-anchor-/-header/-body ids are distinct strings and do not collide
  // with the bare index.)
  it('renders each location index exactly once as a DOM id', () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />);
    mockLocations.forEach(({ index }) => {
      expect(document.querySelectorAll(`#${index}`)).toHaveLength(1);
    });
  });

  // Cross-lane-safe expansion read (docs/test-setup-playbook.md): find the
  // expanded card via .card.active and read the id OFF it — never
  // getElementById(index) + classList, which the wrapper id used to shadow.
  it('clicking a card header expands it; clicking again collapses it', () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />);

    fireEvent.click(screen.getByText("Balder's Gate"));
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('balders-gate');

    // Toggle-off: the same click closes the card (expandCard clears the
    // ?index= param — previously only covered incidentally in
    // Locations.overlayDialog.test.jsx).
    fireEvent.click(screen.getByText("Balder's Gate"));
    expect(document.querySelector('.card.active')).toBeNull();
  });

  it('expands and scrolls to the ?index= deep-link target', async () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />, ['/locations?index=waterdeep']);

    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('waterdeep');

    // The deep-linked card is scrolled into view (rAF-deferred — waitFor,
    // sibling convention: Maneuvers2024.hiddenDeepLink.test.jsx). The test
    // previously claimed "scrolls" without asserting it.
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('waterdeep'));
  });

  // Regression: the fullscreen .cover-overlay (fixed z-index 100) leaked into
  // print output — a giant full-viewport map image in a paper handout. The
  // no-print utility class (print.css: body .no-print { display: none }) is
  // the lock; jsdom does not apply print.css, so the live computed-style
  // probe (docs/test-setup-playbook.md "Print-layout probe") is the
  // visibility verification.
  it('marks the image overlay no-print so it stays out of print output', () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />);
    fireEvent.click(screen.getByText('Neverwinter'));
    fireEvent.click(screen.getByText('Image'));
    const overlay = document.querySelector('.cover-overlay');
    expect(overlay).toHaveClass('cover-overlay', 'no-print');
  });

  // Close-UX backlog item (2026-12-10): Escape must close the map overlay
  // WITHOUT touching the lane's URL-driven card state (card stays expanded,
  // ?index= param untouched), and must be inert when no overlay is open.
  // Dialog semantics + focus return live in Locations.overlayDialog.test.jsx.
  it('Escape closes an open overlay without touching card/URL state; no-op when none is open', () => {
    useLocationsState.data = mockLocations;
    render(
      <MemoryRouter initialEntries={['/locations?index=neverwinter']}>
        <SearchProbe />
        <Locations />
      </MemoryRouter>
    );

    // No overlay open: Escape changes nothing and does not throw.
    expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow();
    expect(document.querySelector('.cover-overlay')).toBeNull();
    expect(document.querySelector('.card.active').id).toBe('neverwinter');

    // Open the overlay, then Escape: it closes; the expanded card and the
    // deep-link URL are untouched.
    fireEvent.click(screen.getByText('Image'));
    expect(document.querySelector('.cover-overlay')).not.toBeNull();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(document.querySelector('.cover-overlay')).toBeNull();
    expect(document.querySelector('.card.active').id).toBe('neverwinter');
    expect(screen.getByTestId('url-probe')).toHaveTextContent('?index=neverwinter');
  });

  // Click-anywhere-to-close must be preserved on the overlay surface
  // (acceptance criterion 3 — regression lock). The close-button path is
  // covered in Locations.overlayDialog.test.jsx; this pins the surface
  // itself (onClick lives on the overlay div, not only the button).
  it('closes the image overlay when the overlay surface is clicked', () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />, ['/locations?index=neverwinter']);
    fireEvent.click(screen.getByText('Image'));
    const overlay = document.querySelector('.cover-overlay');
    expect(overlay).not.toBeNull();

    fireEvent.click(overlay);

    expect(document.querySelector('.cover-overlay')).toBeNull();
  });
});

// Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
// page title): the rules-lane .page-header + h1.card-title pattern
// (Conditions.jsx), exactly one h1 carrying the lane's nav title, above the
// location cards inside the lane's .list.
describe('Locations — page heading (one h1 per page)', () => {
  beforeEach(() => {
    useLocationsState.data = mockLocations;
  });

  it('renders exactly one h1 with the lane title, above the location cards', () => {
    renderWithRouter(<Locations />);

    const headings = document.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    const heading = headings[0];
    expect(heading).toHaveTextContent('Locations');
    expect(heading).toHaveClass('card-title');
    const pageHeader = heading.closest('.page-header');
    expect(pageHeader).not.toBeNull();

    // Document-order lock (jsdom has no geometry — WeaponMastery2024.test.jsx
    // pattern): the header precedes the first location card, and lives inside
    // the lane's .list like the rules-lane headings.
    const firstCard = document.querySelector('#balders-gate');
    expect(firstCard).not.toBeNull();
    expect(pageHeader.compareDocumentPosition(firstCard)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(pageHeader.closest('.list')).not.toBeNull();
  });
});

// Print-only map image (2026-12-11 QA backlog): the full-screen overlay is
// no-print on both consumers, so a printed location handout carried text
// only. The expanded card body now renders a print-only <img> of the map —
// hidden on screen (.location-print-map in Locations.css), revealed by
// print.css's `body .force-print` rule. jsdom does not apply print.css, so
// the unit lock is the class/src contract; the screen-vs-print visibility
// proof is the live print-emulation probe (docs/test-setup-playbook.md
// "Print-layout probe").
describe('Locations — print-only map image', () => {
  beforeEach(() => {
    useLocationsState.data = mockLocations;
  });

  it('expanded location WITH an image renders the print-only map img in the card body', () => {
    renderWithRouter(<Locations />, ['/locations?index=neverwinter']);
    const body = document.querySelector('#neverwinter-body');
    expect(body).not.toBeNull();
    const img = body.querySelector('img.location-print-map');
    expect(img).not.toBeNull();
    // force-print is the print.css reveal contract; src mirrors the overlay
    // derivation (BASE_URL + images/<file>) — asserted with toContain because
    // vitest's BASE_URL differs from the app's (sibling convention:
    // MonsterStats.imageFallback.test.jsx).
    expect(img).toHaveClass('force-print');
    expect(img.getAttribute('src')).toContain('images/neverwinter-map.jpg');
    expect(img).toHaveAttribute('alt', 'Neverwinter map');
  });

  it('renders no print-only map unless the expanded card HAS an image', () => {
    renderWithRouter(<Locations />, ['/locations?index=balders-gate']);
    // Expanded but image-less: the body itself renders — just no map inside.
    const body = document.querySelector('#balders-gate-body');
    expect(body).not.toBeNull();
    expect(body.querySelector('img.location-print-map')).toBeNull();
    // Collapsed neverwinter HAS an image but stays collapsed — the img lives
    // only inside the expanded card body, so none renders anywhere.
    expect(document.querySelectorAll('img.location-print-map')).toHaveLength(0);
  });
});

// Oversized expanded cards fragment into ghost/blank pages in print
// (2026-12-11 QA backlog): print.css's `body .card { break-inside: avoid }`
// splits a description taller than one printed page into an empty card-box
// page + text pages. The Locations.css @media print exception releases the
// EXPANDED card to normal fragmentation via the `.location-card.active`
// selector. jsdom does not apply external CSS files, so the unit lock is the
// class contract the CSS depends on (same convention as the force-print lock
// above); the computed-breakInside proof is the live print-emulation probe
// (docs/test-setup-playbook.md "Print-layout probe").
describe('Locations — print break-inside exception class contract', () => {
  beforeEach(() => {
    useLocationsState.data = mockLocations;
  });

  it('every card is a location-card; exactly the expanded card is .location-card.active', () => {
    renderWithRouter(<Locations />, ['/locations?index=neverwinter']);
    const cards = document.querySelectorAll('.location-card');
    // Dropping the class from the card JSX silently kills the print
    // exception (ghost pages return) — lock it on every card.
    expect(cards).toHaveLength(mockLocations.length);
    const expandedCard = document.querySelector('#neverwinter');
    expect(expandedCard).not.toBeNull();
    cards.forEach(card => {
      expect(card).toHaveClass('card');
      // Collapsed cards carry location-card WITHOUT active — they keep
      // print.css's break-inside: avoid.
      if (card !== expandedCard) expect(card).not.toHaveClass('active');
    });

    // Exactly one card may match the exception selector per print, and it
    // must be the expanded card carrying BOTH classes.
    const exceptionTargets = document.querySelectorAll('.location-card.active');
    expect(exceptionTargets).toHaveLength(1);
    expect(exceptionTargets[0]).toBe(expandedCard);
    expect(exceptionTargets[0]).toHaveClass('location-card', 'active');
  });
});