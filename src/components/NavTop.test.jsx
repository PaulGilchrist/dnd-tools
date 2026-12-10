import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NavTop from './NavTop';
import { setLocalStorageString } from '../utils/localStorage';

const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../context/RuleVersionContext', () => ({
    useRuleVersion: () => mockRuleVersionState,
}));

vi.mock('../context/ThemeContext', () => ({
    useTheme: () => ({ theme: 'dark', toggleTheme: vi.fn() }),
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

// Harness drives re-renders on toggle: the mocked useRuleVersion reads a
// mutable state object, so setRuleVersion must mutate it AND bump React state
// or the component never re-reads the mock (same-element bailout pitfall).
function renderNavTop() {
    function Harness() {
        const [, setTick] = useState(0);
        mockRuleVersionState.setRuleVersion = (version) => {
            mockRuleVersionState.ruleVersion = version;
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