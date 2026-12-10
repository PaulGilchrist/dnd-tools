import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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
});