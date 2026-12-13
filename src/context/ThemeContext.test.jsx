// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ThemeProvider, useTheme } from './ThemeContext';
import { LOCAL_STORAGE_KEYS } from '../utils/localStorage';

// No vi.mock here (same rationale as RuleVersionContext.test.jsx): the real
// utils/localStorage module works under jsdom, and the provider only uses the
// RAW-string get/set helpers — asserting against real localStorage is stronger
// than a mock and keeps the key strings honest.
//
// Scope: the resolveTheme contract (param > stored > dark) is locked in
// utils/theme.test.js and cross-tab storage sync in
// ThemeContext.crossTab.test.jsx. This suite owns the PROVIDER wiring: mount
// resolve + self-heal write, param precedence/consumption, toggle
// write-through, and the reload regression.

// Point the jsdom URL at a path with the given search (e.g. '?theme=light').
const setSearch = (search) => {
    window.history.replaceState(null, '', `/${search}`);
};

describe('ThemeContext', () => {
    beforeEach(() => {
        // jsdom's in-memory localStorage persists across tests in a file;
        // reset only the key this suite touches, and start from a clean URL.
        localStorage.removeItem(LOCAL_STORAGE_KEYS.THEME);
        setSearch('');
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('ThemeProvider', () => {
        it.each([
            { name: 'no stored value resolves dark and writes the key on mount', stored: null, resolved: 'dark' },
            { name: "stored 'light' is adopted", stored: 'light', resolved: 'light' },
            { name: "garbage 'banana' resolves dark and the mount-write converges the key", stored: 'banana', resolved: 'dark' },
        ])('$name', ({ stored, resolved }) => {
            if (stored !== null) {
                localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, stored);
            }

            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe(resolved);
            // Self-heal contract (playbook: the `theme` key is written on
            // every lane visit): the mount-write persists the resolved theme,
            // so garbage values converge and a cold mount seeds the key.
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe(resolved);
        });

        it('applies the ?theme= param over the stored value, paints data-theme, and persists it', () => {
            localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, 'dark');
            setSearch('?theme=light');

            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe('light');
            expect(document.body.getAttribute('data-theme')).toBe('light');
            // Param rewrites storage (preserved behavior).
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('light');
        });

        it('consumes the ?theme= param — strips ONLY that key from the URL on mount, preserving others', () => {
            setSearch('?theme=light&index=fire-bolt');

            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe('light');
            const params = new URLSearchParams(window.location.search);
            expect(params.get('theme')).toBeNull();
            expect(params.get('index')).toBe('fire-bolt');
        });

        it('preserves the existing history state through the param strip (router usr/idx untouched)', () => {
            // React Router v6 keeps its position entry in history.state; the
            // strip must pass it through or back/forward navigation breaks.
            const routerState = { usr: '/spells?theme=light', idx: 3 };
            window.history.replaceState(routerState, '', '/?theme=light');

            renderHook(() => useTheme(), { wrapper: ThemeProvider });

            expect(new URLSearchParams(window.location.search).get('theme')).toBeNull();
            expect(window.history.state).toEqual(routerState);
        });

        it.each([
            { name: 'falls back to the stored theme', stored: 'light', resolved: 'light' },
            { name: 'falls back to dark with no stored value', stored: null, resolved: 'dark' },
        ])('consumes a garbage ?theme= param and $name', ({ stored, resolved }) => {
            if (stored !== null) {
                localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, stored);
            }
            setSearch('?theme=garbage');

            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe(resolved);
            // The garbage param is consumed like a valid one — it must not
            // linger to re-apply on reload.
            expect(new URLSearchParams(window.location.search).get('theme')).toBeNull();
        });

        it('toggle flips and persists in both directions; a consumed param does not re-apply on reload', () => {
            // Core regression: pre-fix, '?theme=light' stayed in the URL and a
            // fresh provider silently reverted the user's toggle on every
            // reload.
            localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, 'dark');
            setSearch('?theme=light');

            const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider });
            // The param wins once.
            expect(result.current.theme).toBe('light');

            // Toggle write-through, both directions.
            act(() => {
                result.current.toggleTheme();
            });
            expect(result.current.theme).toBe('dark');
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('dark');

            act(() => {
                result.current.toggleTheme();
            });
            expect(result.current.theme).toBe('light');
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('light');

            // Simulated reload: a fresh provider on the (now clean) URL keeps
            // the user's latest toggle, not the consumed param's theme.
            setSearch(window.location.search);
            const { result: reloaded } = renderHook(() => useTheme(), { wrapper: ThemeProvider });
            expect(reloaded.current.theme).toBe('light');
        });

        it('leaves a clean URL untouched (no replaceState churn without the param)', () => {
            const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

            renderHook(() => useTheme(), { wrapper: ThemeProvider });

            expect(replaceStateSpy).not.toHaveBeenCalled();
        });
    });

    describe('useTheme', () => {
        it('throws error when used outside provider', () => {
            const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

            expect(() => {
                renderHook(() => useTheme());
            }).toThrow();

            consoleSpy.mockRestore();
        });
    });
});
