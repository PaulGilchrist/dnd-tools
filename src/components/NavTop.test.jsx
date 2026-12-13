// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NavTop from './NavTop';
import { setLocalStorageString } from '../utils/localStorage';

// Close-on-navigation seam: react-router-dom's useLocation is mocked against
// a mutable state object (vi.hoisted — the mock factory runs before the module
// body) so tests can drive route changes; the actual exports (MemoryRouter,
// NavLink) are preserved via spread, leaving the existing harnesses untouched.
const { mockNavLocation } = vi.hoisted(() => ({
    mockNavLocation: { pathname: '/' },
}));

vi.mock('react-router-dom', async (importOriginal) => {
    const actual = await importOriginal();
    // Faithful to the real router: the location object identity only changes
    // on navigation, not on unrelated re-renders (the close-on-nav effect
    // keys on this identity).
    let cached = { ...mockNavLocation };
    return {
        ...actual,
        useLocation: () => {
            if (cached.pathname !== mockNavLocation.pathname) {
                cached = { ...mockNavLocation };
            }
            return cached;
        },
    };
});

const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };
const mockThemeState = { theme: 'dark', toggleTheme: vi.fn() };
const mockOnOpenSearch = vi.fn();

vi.mock('../context/RuleVersionContext', () => ({
    useRuleVersion: () => mockRuleVersionState,
}));

vi.mock('../context/ThemeContext', () => ({
    useTheme: () => mockThemeState,
}));

// Spread actual so LOCAL_STORAGE_KEYS stays the REAL key strings (playbook:
// never mock constant modules with invented values).
vi.mock('../utils/localStorage', async () => {
    const actual = await vi.importActual('../utils/localStorage');
    return {
        ...actual,
        setLocalStorageString: vi.fn(),
    };
});

// Harness drives re-renders on toggle: the mocked contexts read mutable state
// objects, so the setters must mutate them AND bump React state or the
// component never re-reads the mock (same-element bailout pitfall).
function renderNavTop() {
    function Harness() {
        const [, setTick] = useState(0);
        mockRuleVersionState.setRuleVersion = (version) => {
            mockRuleVersionState.ruleVersion = version;
            setTick((n) => n + 1);
        };
        // Mirrors the real ThemeContext toggle (dark <-> light flip).
        mockThemeState.toggleTheme = () => {
            mockThemeState.theme = mockThemeState.theme === 'dark' ? 'light' : 'dark';
            setTick((n) => n + 1);
        };
        return (
            <MemoryRouter>
                <NavTop onOpenSearch={mockOnOpenSearch} />
            </MemoryRouter>
        );
    }
    return render(<Harness />);
}

describe('NavTop rule version toggle', () => {
    beforeEach(() => {
        mockRuleVersionState.ruleVersion = '5e';
        vi.clearAllMocks();
    });

    // Each case covers the full contract: mount-time rendering of the saved
    // version, toggle to the other (with persistence to the REAL localStorage
    // key), and toggle back.
    it.each([
        ['5e', '2024'],
        ['2024', '5e'],
    ])('reflects the active version (%s), toggles + persists the other, then toggles back', (initial, other) => {
        mockRuleVersionState.ruleVersion = initial;
        renderNavTop();
        const active = screen.getByRole('button', { name: initial });
        const inactive = screen.getByRole('button', { name: other });

        expect(active).toHaveAttribute('aria-pressed', 'true');
        expect(inactive).toHaveAttribute('aria-pressed', 'false');
        expect(active).toHaveClass('active');
        expect(inactive).not.toHaveClass('active');

        fireEvent.click(inactive);
        expect(inactive).toHaveAttribute('aria-pressed', 'true');
        expect(active).toHaveAttribute('aria-pressed', 'false');
        expect(inactive).toHaveClass('active');
        expect(active).not.toHaveClass('active');
        // Literal key: pins persistence to the real 'ruleVersion' storage key.
        expect(setLocalStorageString).toHaveBeenCalledWith('ruleVersion', other);

        fireEvent.click(active);
        expect(active).toHaveAttribute('aria-pressed', 'true');
        expect(inactive).toHaveAttribute('aria-pressed', 'false');
        expect(active).toHaveClass('active');
        expect(inactive).not.toHaveClass('active');
        expect(setLocalStorageString).toHaveBeenLastCalledWith('ruleVersion', initial);
    });
});

describe('NavTop theme toggle', () => {
    beforeEach(() => {
        mockThemeState.theme = 'dark';
        vi.clearAllMocks();
    });

    // The accessible name IS the state cue: queried by role+name. The
    // .navTop-theme-toggle class hook is asserted once (component-scoped CSS
    // depends on it); the icon classes carry the visual state, hidden from AT.
    it('announces the current theme in the accessible name and flips name + icon on toggle', () => {
        renderNavTop();
        const button = screen.getByRole('button', { name: 'Theme: dark' });
        expect(button).toHaveClass('navTop-theme-toggle');
        expect(button.querySelector('i')).toHaveClass('fa-sun');
        expect(button.querySelector('i')).toHaveAttribute('aria-hidden', 'true');

        fireEvent.click(button);
        const light = screen.getByRole('button', { name: 'Theme: light' });
        expect(light).toBe(button); // same node, name updated in place
        expect(light.querySelector('i')).toHaveClass('fa-moon');

        fireEvent.click(light);
        expect(screen.getByRole('button', { name: 'Theme: dark' })).toBe(button);
        expect(button.querySelector('i')).toHaveClass('fa-sun');
    });
});

describe('NavTop nav toggler', () => {
    beforeEach(() => {
        mockRuleVersionState.ruleVersion = '5e';
        vi.clearAllMocks();
    });

    const getToggler = () => document.querySelector('.navbar-toggler');

    // Bootstrap (main.jsx bundle) manages the DOM `aria-expanded` on toggle;
    // the JSX value is a STATIC initial `false` that React never re-writes
    // (virtual-DOM diff sees no change), so it must survive re-renders and
    // never fight Bootstrap's attribute updates.
    it('is an icon-only button named "Toggle navigation" whose attributes survive re-renders', () => {
        renderNavTop();
        const toggler = getToggler();
        expect(toggler).toHaveAttribute('aria-label', 'Toggle navigation');
        expect(toggler).toHaveAttribute('aria-expanded', 'false');
        // The accessible name comes SOLELY from the aria-label — the button
        // stays icon-only (no text node, no visually-hidden text).
        expect(toggler.textContent).toBe('');
        expect(toggler.querySelector('.navbar-toggler-icon')).not.toBeNull();
        expect(screen.getByRole('button', { name: 'Toggle navigation' })).toBe(toggler);

        // Version + theme flips re-render the nav: same DOM node, attributes
        // untouched by the re-renders.
        fireEvent.click(screen.getByRole('button', { name: '2024' }));
        fireEvent.click(screen.getByRole('button', { name: 'Theme: dark' }));
        expect(getToggler()).toBe(toggler);
        expect(toggler).toHaveAttribute('aria-label', 'Toggle navigation');
        expect(toggler).toHaveAttribute('aria-expanded', 'false');
    });
});

describe('NavTop rules dropdown 2024-only lanes', () => {
    beforeEach(() => {
        mockRuleVersionState.ruleVersion = '5e';
        vi.clearAllMocks();
    });

    // The three 2024-only lanes point at the CANONICAL /2024/rules/* routes:
    // the rendered href IS the contract — a nav click must land directly on
    // the lane with no LegacyRedirect hop. The legacy routes in App.jsx stay
    // for direct entry only (locked by LegacyRedirect.test.jsx).
    const canonicalLinks = [
        { label: 'Backgrounds', href: '/2024/rules/backgrounds' },
        { label: 'Maneuvers', href: '/2024/rules/maneuvers' },
        { label: 'Weapon Mastery', href: '/2024/rules/weapon-mastery' },
    ];
    const legacyHrefs = ['/2024/backgrounds', '/2024/maneuvers', '/2024/weapon-mastery'];

    it('renders the three lanes with canonical hrefs under 2024', () => {
        mockRuleVersionState.ruleVersion = '2024';
        renderNavTop();

        canonicalLinks.forEach(({ label, href }) => {
            const link = screen.getByRole('link', { name: label });
            expect(link).toHaveAttribute('href', href);
        });

        // The legacy redirect paths never appear in the nav DOM
        legacyHrefs.forEach(legacy => {
            expect(document.querySelector(`a[href="${legacy}"]`), legacy).toBeNull();
        });
    });

    it('omits the three lanes entirely under 5e (requiredVersion gate)', () => {
        renderNavTop();

        // A 5e user can never click these links — the gate removes them from
        // the DOM, so the legacy redirect's version auto-switch is unreachable
        // from nav (behavior-neutral repoint).
        canonicalLinks.forEach(({ label, href }) => {
            expect(screen.queryByRole('link', { name: label }), label).toBeNull();
            expect(document.querySelector(`a[href="${href}"]`), href).toBeNull();
        });
        legacyHrefs.forEach(legacy => {
            expect(document.querySelector(`a[href="${legacy}"]`), legacy).toBeNull();
        });
    });
});

describe('NavTop search button', () => {
    beforeEach(() => {
        mockRuleVersionState.ruleVersion = '5e';
        vi.clearAllMocks();
    });

    it('opens the search palette via the onOpenSearch callback', () => {
        renderNavTop();
        fireEvent.click(screen.getByRole('button', { name: 'Search' }));
        expect(mockOnOpenSearch).toHaveBeenCalledTimes(1);
    });
});

describe('NavTop close-on-navigation', () => {
    // Locks the location-change wiring: an OPEN panel is closed manually on
    // navigation (`.show` dropped + the toggler's aria-expanded re-synced —
    // Bootstrap's Collapse API is not reachable as a global under Vite, so
    // the component mirrors what Collapse.hide() leaves behind). A CLOSED
    // panel is never touched.
    const PANEL_ID = 'navbarSupportedContent';
    let requestNavigate;

    function renderNavTopAtLocation() {
        function Harness() {
            const [, setTick] = useState(0);
            requestNavigate = (pathname) => {
                mockNavLocation.pathname = pathname;
                act(() => setTick((n) => n + 1));
            };
            return (
                <MemoryRouter>
                    <NavTop onOpenSearch={mockOnOpenSearch} />
                </MemoryRouter>
            );
        }
        return render(<Harness />);
    }

    const getPanel = () => document.getElementById(PANEL_ID);
    const getToggler = () => document.querySelector('.navbar-toggler');
    // Simulate Bootstrap's data-api having opened the panel (the class write
    // + the toggler attribute it performs on open).
    const openPanelLikeBootstrap = () => {
        getPanel().classList.add('show');
        getToggler().setAttribute('aria-expanded', 'true');
    };

    beforeEach(() => {
        mockNavLocation.pathname = '/spells';
        mockRuleVersionState.ruleVersion = '5e';
        vi.clearAllMocks();
    });

    afterEach(() => {
        mockNavLocation.pathname = '/';
        const panel = getPanel();
        if (panel) {
            panel.classList.remove('show');
        }
    });

    it('closes the open panel and re-syncs aria-expanded on route change', () => {
        renderNavTopAtLocation();
        openPanelLikeBootstrap();
        expect(getPanel()).toHaveClass('show');

        requestNavigate('/magic-items');

        expect(getPanel()).not.toHaveClass('show');
        // The collapse base class survives, so `.collapse:not(.show)` hides it
        expect(getPanel()).toHaveClass('collapse');
        expect(getToggler()).toHaveAttribute('aria-expanded', 'false');
    });

    it('leaves a closed panel and its attributes untouched on route change', () => {
        renderNavTopAtLocation();

        requestNavigate('/magic-items');

        expect(getPanel()).not.toHaveClass('show');
        expect(getToggler()).toHaveAttribute('aria-expanded', 'false');
    });
});