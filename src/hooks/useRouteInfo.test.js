// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mock react-router-dom useLocation (the hook only reads location.pathname)
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useLocation: vi.fn(),
    };
});

import { useLocation } from 'react-router-dom';
import useRouteInfo from './useRouteInfo';

describe('useRouteInfo', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useLocation.mockReturnValue({ pathname: '/' });
    });

    // Gated labels (Backgrounds, Maneuvers, Weapon Mastery) are pinned in
    // navRoutes.test.js; here we verify the hook applies the gate.
    it('gates versioned dropdown items by ruleVersion', () => {
        const gated = ['Backgrounds', 'Maneuvers', 'Weapon Mastery'];
        const ungated = ['General', 'Classes', 'Races'];

        const rulesItems = (ruleVersion) => {
            const { result } = renderHook(() => useRouteInfo(ruleVersion));
            const rulesDropdown = result.current.navRoutes.find(route => route.key === 'rules');
            return rulesDropdown.items;
        };

        // 5e: gated items excluded, ungated items kept
        const items5e = rulesItems('5e');
        gated.forEach(label => {
            expect(items5e.find(item => item.label === label), label).toBeUndefined();
        });
        ungated.forEach(label => {
            expect(items5e.find(item => item.label === label), label).toBeDefined();
        });

        // 2024: gated items included
        const items2024 = rulesItems('2024');
        [...gated, ...ungated].forEach(label => {
            expect(items2024.find(item => item.label === label), label).toBeDefined();
        });

        // No ruleVersion: no gating, everything is shown
        const itemsAll = rulesItems(undefined);
        gated.forEach(label => {
            expect(itemsAll.find(item => item.label === label), label).toBeDefined();
        });
    });

    it('starts with empty selection and shows only the selected dropdown', () => {
        const { result } = renderHook(() => useRouteInfo());

        expect(result.current.selected).toBe('');
        expect(result.current.showDropdown('monsters')).toBe(false);

        act(() => {
            result.current.setSelected('monsters');
        });

        expect(result.current.showDropdown('monsters')).toBe(true);
        expect(result.current.showDropdown('rules')).toBe(false);
    });

    it('setSelected directly sets and clears the selection', () => {
        const { result } = renderHook(() => useRouteInfo());

        act(() => {
            result.current.setSelected('monsters');
        });
        expect(result.current.selected).toBe('monsters');

        act(() => {
            result.current.setSelected('');
        });
        expect(result.current.selected).toBe('');
    });

    it('handleSetSelected toggles the same name off and switches to a different name', () => {
        const { result } = renderHook(() => useRouteInfo());

        act(() => {
            result.current.handleSetSelected('monsters');
        });
        expect(result.current.selected).toBe('monsters');

        act(() => {
            result.current.handleSetSelected('rules');
        });
        expect(result.current.selected).toBe('rules');

        act(() => {
            result.current.handleSetSelected('rules');
        });
        expect(result.current.selected).toBe('');
    });

    describe('isDropdownActive', () => {
        it('is true when the pathname starts with one of the dropdown child paths', () => {
            useLocation.mockReturnValue({ pathname: '/rules/classes' });
            const { result } = renderHook(() => useRouteInfo());
            expect(result.current.isDropdownActive('rules')).toBe(true);

            useLocation.mockReturnValue({ pathname: '/monsters/lore' });
            const { result: monstersResult } = renderHook(() => useRouteInfo());
            expect(monstersResult.current.isDropdownActive('monsters')).toBe(true);
        });

        it('is false when the pathname matches no child route', () => {
            // '/rules' alone is not a child item path — only child lanes activate a dropdown
            useLocation.mockReturnValue({ pathname: '/rules' });
            const { result } = renderHook(() => useRouteInfo());
            expect(result.current.isDropdownActive('rules')).toBe(false);

            useLocation.mockReturnValue({ pathname: '/spells' });
            const { result: spellsResult } = renderHook(() => useRouteInfo());
            expect(spellsResult.current.isDropdownActive('monsters')).toBe(false);
        });

        it('is false for an unknown dropdown key', () => {
            useLocation.mockReturnValue({ pathname: '/monsters/lore' });
            const { result } = renderHook(() => useRouteInfo());
            expect(result.current.isDropdownActive('nonexistent')).toBe(false);
        });
    });
});