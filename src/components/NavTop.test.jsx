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
        getLocalStorageString: vi.fn(() => null),
        setLocalStorageString: vi.fn(),
        removeLocalStorageItem: vi.fn(),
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
                <NavTop onOpenSearch={vi.fn()} />
            </MemoryRouter>
        );
    }
    return render(<Harness />);
}

describe('NavTop version toggle', () => {
    beforeEach(() => {
        mockRuleVersionState.ruleVersion = '5e';
        vi.clearAllMocks();
    });

    const getButtons = () => ({
        btn5e: screen.getByRole('button', { name: '5e' }),
        btn2024: screen.getByRole('button', { name: '2024' }),
    });

    it('exposes aria-pressed matching the active version (5e)', () => {
        renderNavTop();
        const { btn5e, btn2024 } = getButtons();
        expect(btn5e).toHaveAttribute('aria-pressed', 'true');
        expect(btn2024).toHaveAttribute('aria-pressed', 'false');
        expect(btn5e).toHaveClass('active');
        expect(btn2024).not.toHaveClass('active');
    });

    it('exposes aria-pressed matching the active version (2024)', () => {
        mockRuleVersionState.ruleVersion = '2024';
        renderNavTop();
        const { btn5e, btn2024 } = getButtons();
        expect(btn5e).toHaveAttribute('aria-pressed', 'false');
        expect(btn2024).toHaveAttribute('aria-pressed', 'true');
        expect(btn2024).toHaveClass('active');
        expect(btn5e).not.toHaveClass('active');
    });

    it('flips aria-pressed and the active class when toggling to 2024', () => {
        renderNavTop();
        const { btn5e, btn2024 } = getButtons();
        fireEvent.click(btn2024);
        expect(btn2024).toHaveAttribute('aria-pressed', 'true');
        expect(btn5e).toHaveAttribute('aria-pressed', 'false');
        expect(btn2024).toHaveClass('active');
        expect(btn5e).not.toHaveClass('active');
    });

    it('persists the chosen version to the real ruleVersion key', () => {
        renderNavTop();
        const { btn2024 } = getButtons();
        fireEvent.click(btn2024);
        expect(setLocalStorageString).toHaveBeenCalledWith('ruleVersion', '2024');
    });

    it('flips aria-pressed back when toggling to 5e', () => {
        mockRuleVersionState.ruleVersion = '2024';
        renderNavTop();
        const { btn5e, btn2024 } = getButtons();
        fireEvent.click(btn5e);
        expect(btn5e).toHaveAttribute('aria-pressed', 'true');
        expect(btn2024).toHaveAttribute('aria-pressed', 'false');
        expect(btn5e).toHaveClass('active');
        expect(btn2024).not.toHaveClass('active');
    });
});

describe('NavTop theme toggle', () => {
    beforeEach(() => {
        mockThemeState.theme = 'dark';
    });

    // The accessible name IS the state cue under test — query it both by the
    // playbook selector contract (.navTop-theme-toggle) and by role+name.
    const getThemeButton = () => document.querySelector('.navTop-theme-toggle');

    it('announces the current theme in the accessible name (dark)', () => {
        renderNavTop();
        const button = getThemeButton();
        expect(button).toHaveAttribute('aria-label', 'Theme: dark');
        expect(screen.getByRole('button', { name: 'Theme: dark' })).toBe(button);
        // Icon swap preserved and hidden from AT
        const icon = button.querySelector('i');
        expect(icon).toHaveClass('fa-sun');
        expect(icon).toHaveAttribute('aria-hidden', 'true');
    });

    it('announces the current theme in the accessible name (light)', () => {
        mockThemeState.theme = 'light';
        renderNavTop();
        const button = getThemeButton();
        expect(button).toHaveAttribute('aria-label', 'Theme: light');
        expect(screen.getByRole('button', { name: 'Theme: light' })).toBe(button);
        const icon = button.querySelector('i');
        expect(icon).toHaveClass('fa-moon');
        expect(icon).toHaveAttribute('aria-hidden', 'true');
    });

    it('flips the announced theme and the icon when toggling', () => {
        renderNavTop();
        expect(getThemeButton()).toHaveAttribute('aria-label', 'Theme: dark');
        expect(getThemeButton().querySelector('i')).toHaveClass('fa-sun');

        fireEvent.click(getThemeButton());
        expect(getThemeButton()).toHaveAttribute('aria-label', 'Theme: light');
        expect(getThemeButton().querySelector('i')).toHaveClass('fa-moon');

        fireEvent.click(getThemeButton());
        expect(getThemeButton()).toHaveAttribute('aria-label', 'Theme: dark');
        expect(getThemeButton().querySelector('i')).toHaveClass('fa-sun');
    });
});

describe('NavTop nav toggler accessible name (run-45 improvement)', () => {
    // Bootstrap (main.jsx bundle) manages the DOM `aria-expanded` on toggle;
    // the JSX value is a STATIC initial `false` that React never re-writes
    // (virtual-DOM diff sees no change), so it must survive re-renders and
    // never fight Bootstrap's attribute updates.
    const getToggler = () => document.querySelector('.navbar-toggler');

    it('carries the accessible name and initial collapsed aria-expanded', () => {
        renderNavTop();
        const toggler = getToggler();
        expect(toggler).toHaveAttribute('aria-label', 'Toggle navigation');
        expect(toggler).toHaveAttribute('aria-expanded', 'false');
        // The accessible name comes SOLELY from the aria-label — the button
        // stays icon-only (no text node, no visually-hidden text).
        expect(toggler.textContent).toBe('');
        expect(toggler.querySelector('.navbar-toggler-icon')).not.toBeNull();
        expect(screen.getByRole('button', { name: 'Toggle navigation' })).toBe(toggler);
    });

    it('keeps both attributes stable across re-renders (version + theme flips)', () => {
        renderNavTop();
        const toggler = getToggler();

        fireEvent.click(screen.getByRole('button', { name: '2024' }));
        fireEvent.click(screen.getByRole('button', { name: 'Theme: dark' }));

        // Same DOM node, attributes untouched by the re-renders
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

    // The three 2024-only lanes point at the CANONICAL /2024/rules/* routes
    // (nav-routes-canonical-paths improvement, 2026-12-11): the rendered href
    // IS the contract — a nav click must land directly on the lane with no
    // LegacyRedirect hop. The legacy routes in App.jsx stay for direct entry
    // only (locked by LegacyRedirect.test.jsx).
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

describe('NavTop close-on-navigation (run-45 improvement)', () => {
    // Locks the location-change wiring: an OPEN panel is closed manually on
    // navigation (`.show` dropped + the toggler's aria-expanded re-synced —
    // Bootstrap's Collapse API is not reachable as a global under Vite, so
    // the component mirrors what Collapse.hide() leaves behind). A CLOSED
    // panel is never touched. The toggler-attribute sync test simulates
    // Bootstrap having set aria-expanded="true" on open (criterion 3: a
    // static JSX value alone would NOT survive that).
    const PANEL_ID = 'navbarSupportedContent';
    let requestNavigate;

    function renderNavTopAtLocation() {
        function Harness() {
            const [, setTick] = useState(0);
            // Mirror the original harness: version flips drive re-renders so
            // the attribute-co-management test exercises a real re-render.
            mockRuleVersionState.setRuleVersion = (version) => {
                mockRuleVersionState.ruleVersion = version;
                setTick((n) => n + 1);
            };
            requestNavigate = (pathname) => {
                mockNavLocation.pathname = pathname;
                act(() => setTick((n) => n + 1));
            };
            return (
                <MemoryRouter>
                    <NavTop onOpenSearch={vi.fn()} />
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
    });

    afterEach(() => {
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

    it('does not fight the static aria-expanded across re-renders while closed', () => {
        renderNavTopAtLocation();

        // Harness-driven re-render (version flip) — the React × Bootstrap
        // attribute co-management contract: the static JSX value never
        // re-writes a Bootstrap-managed attribute.
        fireEvent.click(screen.getByRole('button', { name: '2024' }));
        expect(getToggler()).toHaveAttribute('aria-label', 'Toggle navigation');
        expect(getToggler()).toHaveAttribute('aria-expanded', 'false');
    });
});