import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { RuleVersionProvider, useRuleVersion } from './RuleVersionContext';
import { LOCAL_STORAGE_KEYS } from '../utils/localStorage';

// No vi.mock here: the real utils/localStorage module works under jsdom (see
// docs/test-setup-playbook.md), and the provider only uses the RAW-string
// get/set helpers — asserting against real localStorage is stronger than a
// mock and keeps the key strings honest.

// Dispatch a storage event the way another tab's localStorage write would.
const dispatchStorageEvent = (key, newValue) => {
    act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
    });
};

describe('RuleVersionContext', () => {
    beforeEach(() => {
        // jsdom's in-memory localStorage persists across tests in a file;
        // reset only the key this suite touches.
        localStorage.removeItem(LOCAL_STORAGE_KEYS.RULE_VERSION);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('RuleVersionProvider', () => {
        it('provides default rule version of 5e', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            expect(result.current.ruleVersion).toBe('5e');
        });

        it('loads rule version from localStorage', () => {
            localStorage.setItem(LOCAL_STORAGE_KEYS.RULE_VERSION, '2024');

            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            expect(result.current.ruleVersion).toBe('2024');
        });

        it('updates rule version and saves to localStorage', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            // act()-wrapped: React 19 does not flush updates outside act
            // synchronously (the pre-existing HEAD version of this test was
            // red for exactly this reason — see the repo's act() convention
            // in the hooks tests).
            act(() => {
                result.current.setRuleVersion('2024');
            });

            expect(result.current.ruleVersion).toBe('2024');
            // RAW string, never JSON (playbook pitfall: JSON.parse('5e') throws)
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.RULE_VERSION)).toBe('2024');
        });
    });

    describe('useRuleVersion', () => {
        it('throws error when used outside provider', () => {
            // Suppress console.error for this test
            const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

            expect(() => {
                renderHook(() => useRuleVersion());
            }).toThrow();

            consoleSpy.mockRestore();
        });

        it('returns context when used within provider', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            expect(result.current).toHaveProperty('ruleVersion');
            expect(result.current).toHaveProperty('setRuleVersion');
        });
    });

    describe('cross-tab storage sync (ruleVersion only)', () => {
        it('adopts a valid ruleVersion written by another tab, live, without re-writing it', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });
            expect(result.current.ruleVersion).toBe('5e');

            // The receiving tab must ADOPT, never persist: storage events fire
            // only in OTHER tabs, so writing here would amplify every change
            // and risk a feedback loop.
            const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, '2024');

            expect(result.current.ruleVersion).toBe('2024');
            expect(setItemSpy).not.toHaveBeenCalled();
            // Nothing was persisted back — storage still holds whatever the
            // writing tab put there (nothing, in this synthetic event).
            expect(localStorage.getItem(LOCAL_STORAGE_KEYS.RULE_VERSION)).toBeNull();
        });

        it('ignores storage events for any other key', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            // Bookmarks / filters / known lists stay last-writer-wins: the
            // listener must be a no-op for them (owner-approved scope).
            dispatchStorageEvent(LOCAL_STORAGE_KEYS.SPELL_FILTER, JSON.stringify({ name: 'fire' }));
            dispatchStorageEvent(LOCAL_STORAGE_KEYS.SPELLS_BOOKMARKED, JSON.stringify(['fire-bolt']));

            expect(result.current.ruleVersion).toBe('5e');
        });

        it('ignores an invalid newValue (it would throw useVersionedData)', () => {
            const { result } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, 'banana');
            expect(result.current.ruleVersion).toBe('5e');

            // removeItem()/clear() deliver newValue === null
            dispatchStorageEvent(LOCAL_STORAGE_KEYS.RULE_VERSION, null);
            expect(result.current.ruleVersion).toBe('5e');
        });

        it('removes the storage listener on unmount (no listener leak)', () => {
            const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');

            const { unmount } = renderHook(() => useRuleVersion(), {
                wrapper: RuleVersionProvider,
            });

            unmount();

            expect(removeEventListenerSpy).toHaveBeenCalledWith('storage', expect.any(Function));
        });
    });
});