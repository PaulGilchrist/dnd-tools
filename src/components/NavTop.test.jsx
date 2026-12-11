import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NavTop from './NavTop';
import { setLocalStorageString } from '../utils/localStorage';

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