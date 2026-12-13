// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ThemeProvider, useTheme } from './ThemeContext';
import { LOCAL_STORAGE_KEYS } from '../utils/localStorage';

// Cross-tab storage sync for ThemeContext (run 45 QA) — mirrors
// RuleVersionContext.test.jsx's "cross-tab storage sync" block and its
// dispatchStorageEvent helper. The provider ADOPTS a valid RAW-string `theme`
// written by another tab through the raw state setter (never persisting back)
// and paints data-theme live; garbage/removal/other-key events are no-ops.
// The mount-write contract (theme written on every lane visit) lives in
// ThemeContext.test.jsx's provider suite — the persistence split (mount-write
// + toggle write-through, adoption never persists) is what keeps the two
// contracts coherent.

// Dispatch a storage event the way another tab's localStorage write would.
const dispatchStorageEvent = (key, newValue) => {
    act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
    });
};

describe('ThemeContext cross-tab storage sync (theme only)', () => {
    beforeEach(() => {
        // jsdom's in-memory localStorage persists across tests in a file;
        // reset only the key this suite touches.
        localStorage.removeItem(LOCAL_STORAGE_KEYS.THEME);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('adopts valid themes written by another tab, live, in both directions, without re-writing', () => {
        const { result } = renderHook(() => useTheme(), {
            wrapper: ThemeProvider,
        });
        expect(result.current.theme).toBe('dark');

        // The receiving tab must ADOPT, never persist: storage events fire
        // only in OTHER tabs, so writing here would amplify every change and
        // risk a re-broadcast storm (the sibling's lock).
        const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

        // Both directions in one mount: the listener must stay active after
        // the first adoption (not one-shot), painting data-theme live each
        // time — no reload.
        dispatchStorageEvent(LOCAL_STORAGE_KEYS.THEME, 'light');
        expect(result.current.theme).toBe('light');
        expect(document.body.getAttribute('data-theme')).toBe('light');

        dispatchStorageEvent(LOCAL_STORAGE_KEYS.THEME, 'dark');
        expect(result.current.theme).toBe('dark');
        expect(document.body.getAttribute('data-theme')).toBe('dark');

        expect(setItemSpy).not.toHaveBeenCalled();
        // Nothing was persisted back — storage still holds this tab's
        // mount-write value ('dark'), not the adopted values (a clobbered
        // stored value fails this lock).
        expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('dark');
    });

    it('ignores out-of-scope storage events (other keys, garbage, removal)', () => {
        const { result } = renderHook(() => useTheme(), {
            wrapper: ThemeProvider,
        });

        // Filters / bookmarks / known lists stay last-writer-wins: the
        // listener must be a no-op for them (owner-approved scope — mirrors
        // the sibling).
        dispatchStorageEvent(LOCAL_STORAGE_KEYS.SPELL_FILTER, JSON.stringify({ name: 'fire' }));
        dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, '2024');

        // Garbage must never adopt: the RAW `theme` key is never JSON.parse'd
        // and resolveTheme gates on strict 'light'/'dark' — a storage event
        // carrying anything else paints a theme face that doesn't exist.
        dispatchStorageEvent(LOCAL_STORAGE_KEYS.THEME, 'banana');
        expect(result.current.theme).toBe('dark');

        // removeItem()/clear() deliver newValue === null.
        dispatchStorageEvent(LOCAL_STORAGE_KEYS.THEME, null);
        expect(result.current.theme).toBe('dark');
        expect(document.body.getAttribute('data-theme')).toBe('dark');
    });

    it('user toggles still write through after a cross-tab adoption', () => {
        const { result } = renderHook(() => useTheme(), {
            wrapper: ThemeProvider,
        });
        // The mount-write seeded storage with 'dark'.
        expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('dark');

        dispatchStorageEvent(LOCAL_STORAGE_KEYS.THEME, 'light');
        expect(result.current.theme).toBe('light');
        expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('dark');

        // The adoption path must not have disabled the toggle's write-through.
        // (Two toggles so the final stored value is DISCRIMINATING: one toggle
        // after adopting 'light' lands back on 'dark', the mount value.)
        act(() => {
            result.current.toggleTheme();
        });
        expect(result.current.theme).toBe('dark');
        act(() => {
            result.current.toggleTheme();
        });
        expect(result.current.theme).toBe('light');
        expect(localStorage.getItem(LOCAL_STORAGE_KEYS.THEME)).toBe('light');
    });

    it('removes the storage listener on unmount (no listener leak)', () => {
        const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');

        const { unmount } = renderHook(() => useTheme(), {
            wrapper: ThemeProvider,
        });

        unmount();

        expect(removeEventListenerSpy).toHaveBeenCalledWith('storage', expect.any(Function));
    });
});