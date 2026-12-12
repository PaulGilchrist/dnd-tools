import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ThemeProvider, useTheme } from './ThemeContext';
import { LOCAL_STORAGE_KEYS } from '../utils/localStorage';

// No vi.mock here (same rationale as RuleVersionContext.test.jsx): the real
// utils/localStorage module works under jsdom, and the provider only uses the
// RAW-string get/set helpers — asserting against real localStorage is stronger
// than a mock and keeps the key strings honest.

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
        it('defaults to dark when no param and no stored value', () => {
            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe('dark');
        });

        it('loads stored theme from localStorage', () => {
            localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, 'light');

            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe('light');
        });

        it('writes the resolved theme on mount — every lane visit rewrites the key (self-heal contract)', () => {
            // No stored value: the cold mount persists the default. The
            // boot/resolve self-heal depends on this write (playbook: the
            // `theme` key is written on every lane visit) — the persistence
            // split (mount-write + toggle write-through, adoption never
            // persists) must not drop it.
            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe('dark');
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('dark');
        });

        it('mount-write normalizes a garbage stored value to the resolved theme', () => {
            // resolveTheme gates the RAW-string key on strict 'light' — garbage
            // falls back to dark, and the mount-write converges the key.
            localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, 'banana');

            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe('dark');
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('dark');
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

        it('consumes the ?theme= param — strips it from the URL on mount', () => {
            setSearch('?theme=light');

            renderHook(() => useTheme(), { wrapper: ThemeProvider });

            expect(window.location.search).not.toContain('theme');
            expect(new URLSearchParams(window.location.search).get('theme')).toBeNull();
        });

        it('strips ONLY the theme param, preserving others (?theme=light&index=fire-bolt)', () => {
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

            expect(window.location.search).not.toContain('theme');
            expect(window.history.state).toEqual(routerState);
        });

        it('consumes a garbage param and falls back to the stored theme', () => {
            localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, 'light');
            setSearch('?theme=garbage');

            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe('light');
            expect(window.location.search).not.toContain('theme');
        });

        it('consumes a garbage param and falls back to dark with no stored value', () => {
            setSearch('?theme=garbage');

            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });

            expect(result.current.theme).toBe('dark');
            expect(window.location.search).not.toContain('theme');
        });

        it('a reload without the param keeps the user toggle (core regression: param re-applied on every reload)', () => {
            // Cold load with the param over a stored dark: param wins once.
            localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, 'dark');
            setSearch('?theme=light');

            const first = renderHook(() => useTheme(), { wrapper: ThemeProvider });
            expect(first.result.current.theme).toBe('light');

            // User toggles to dark.
            act(() => {
                first.result.current.toggleTheme();
            });
            expect(first.result.current.theme).toBe('dark');
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('dark');

            // Simulated reload: a fresh provider on the (now clean) URL keeps
            // the toggle. Pre-fix, '?theme=light' was still in the URL here
            // and silently reverted the theme to light.
            setSearch(window.location.search);
            const second = renderHook(() => useTheme(), { wrapper: ThemeProvider });
            expect(second.result.current.theme).toBe('dark');
        });

        it('toggle updates theme and persists to localStorage', () => {
            const { result } = renderHook(() => useTheme(), {
                wrapper: ThemeProvider,
            });
            expect(result.current.theme).toBe('dark');

            act(() => {
                result.current.toggleTheme();
            });

            expect(result.current.theme).toBe('light');
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('light');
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