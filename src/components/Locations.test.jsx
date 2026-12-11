import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Locations from './Locations';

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

// Minimal renderable location shapes (indices mirror public/data/locations.json).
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

describe('Locations', () => {
  beforeEach(() => {
    useLocationsState.data = [];
    useLocationsState.loading = false;
    vi.clearAllMocks();
  });

  const renderWithRouter = (component, initialEntries) =>
    render(<MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>);

  it('shows loading message when loading', () => {
    useLocationsState.loading = true;
    renderWithRouter(<Locations />);
    expect(screen.getByText('Loading locations...')).toBeInTheDocument();
  });

  it('renders each location index exactly once as a DOM id (card carries it; wrapper must not duplicate)', () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />);
    // Regression lock (docs/test-setup-playbook.md): the list wrapper and the
    // inner card used to share id=<index> (duplicate nested DOM ids — invalid
    // HTML; the same class d83b305 cleaned in spells/monsters/equipment).
    // Only the card carries the id now, so each index must appear exactly
    // once — re-adding a wrapper id flips the count to 2 and fails. (The
    // sibling scroll-anchor-/-header/-body ids are distinct strings and do
    // not collide with the bare index.)
    expect(document.querySelectorAll('#balders-gate')).toHaveLength(1);
    expect(document.querySelectorAll('#waterdeep')).toHaveLength(1);
  });

  it('expands the clicked location card — .card.active carries the location index', () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />);
    fireEvent.click(screen.getByText("Balder's Gate"));
    // Cross-lane-safe expansion read (docs/test-setup-playbook.md): find the
    // expanded card via .card.active and read the id OFF it — never
    // getElementById(index) + classList, which the wrapper id used to shadow.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('balders-gate');
  });

  it('expands and scrolls to the ?index= deep-link target', () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />, ['/locations?index=waterdeep']);
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('waterdeep');
  });

  // Regression: the fullscreen .cover-overlay (fixed z-index 100) leaked into
  // print output — a giant full-viewport map image in a paper handout. The
  // no-print utility class (print.css: body .no-print { display: none }) is
  // the lock. jsdom does not apply print.css, so the live computed-style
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
  // WITHOUT touching the lane's URL-driven card state (the card stays
  // expanded and the ?index= param is untouched).
  it('closes the image overlay on Escape while leaving the card expanded', () => {
    useLocationsState.data = mockLocations;
    render(
      <MemoryRouter initialEntries={['/locations?index=neverwinter']}>
        <SearchProbe />
        <Locations />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByText('Image'));
    expect(document.querySelector('.cover-overlay')).not.toBeNull();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(document.querySelector('.cover-overlay')).toBeNull();
    // Underlying lane state unchanged: card still expanded, URL untouched.
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard.id).toBe('neverwinter');
    expect(screen.getByTestId('url-probe')).toHaveTextContent('?index=neverwinter');
  });

  it('Escape with no overlay open is a no-op (no card collapse, no throw)', () => {
    useLocationsState.data = mockLocations;
    renderWithRouter(<Locations />, ['/locations?index=neverwinter']);

    expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow();

    // No overlay was ever rendered; the expanded card is untouched.
    expect(document.querySelector('.cover-overlay')).toBeNull();
    expect(document.querySelector('.card.active').id).toBe('neverwinter');
  });

  // Click-anywhere-to-close must be preserved on the overlay surface
  // (acceptance criterion 3 — regression lock for the existing behavior).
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
    useLocationsState.loading = false;
    vi.clearAllMocks();
  });

  const renderWithRouter = (component) =>
    render(<MemoryRouter>{component}</MemoryRouter>);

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
    useLocationsState.loading = false;
    vi.clearAllMocks();
  });

  const renderWithRouter = (component, initialEntries) =>
    render(<MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>);

  // mockLocations: neverwinter carries image:'neverwinter-map.jpg';
  // balders-gate and waterdeep have no image field.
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

  it('expanded location WITHOUT an image renders no print-only map img', () => {
    renderWithRouter(<Locations />, ['/locations?index=balders-gate']);
    const body = document.querySelector('#balders-gate-body');
    // Sanity: the expanded body itself renders — just no map inside it.
    expect(body).not.toBeNull();
    expect(body.querySelector('img.location-print-map')).toBeNull();
  });

  it('collapsed cards render no print-only map img', () => {
    renderWithRouter(<Locations />);
    // Neverwinter HAS an image but stays collapsed — the img lives only
    // inside the expanded card body.
    expect(document.querySelectorAll('img.location-print-map')).toHaveLength(0);
  });
});

// Oversized expanded cards fragment into ghost/blank pages in print
// (2026-12-11 QA backlog): print.css's `body .card { break-inside: avoid }`
// splits a description taller than one printed page into an empty
// card-box page + text pages. The Locations.css @media print exception
// releases the EXPANDED card to normal fragmentation via the
// `.location-card.active` selector. jsdom does not apply external CSS
// files, so the unit lock is the class contract the CSS depends on (same
// convention as the force-print lock above); the computed-breakInside
// proof is the live print-emulation probe (docs/test-setup-playbook.md
// "Print-layout probe").
describe('Locations — print break-inside exception class contract', () => {
  beforeEach(() => {
    useLocationsState.data = mockLocations;
    useLocationsState.loading = false;
    vi.clearAllMocks();
  });

  const renderWithRouter = (component, initialEntries) =>
    render(<MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>);

  it('every card carries the lane-scoped location-card class', () => {
    renderWithRouter(<Locations />);
    // Dropping the class from the card JSX silently kills the print
    // exception (ghost pages return) — lock it on every card.
    const cards = document.querySelectorAll('.location-card');
    expect(cards).toHaveLength(mockLocations.length);
    // Collapsed cards carry location-card WITHOUT active — they keep
    // print.css's break-inside: avoid.
    cards.forEach(card => {
      expect(card).toHaveClass('card');
      expect(card).not.toHaveClass('active');
    });
  });

  it('the expanded card carries BOTH location-card and active — the exception target', () => {
    renderWithRouter(<Locations />, ['/locations?index=neverwinter']);
    const activeCard = document.querySelector('.card.active');
    expect(activeCard).not.toBeNull();
    expect(activeCard).toHaveClass('location-card', 'active');
    // Exactly one card may match the exception selector per print.
    expect(document.querySelectorAll('.location-card.active')).toHaveLength(1);
  });
});