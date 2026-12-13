// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mock the module with vi.mock
vi.mock('../utils/localStorage', () => {
   const mockGetLocalStorageItem = vi.fn(() => null);
   return {
      LOCAL_STORAGE_KEYS: {
         SPELLS_KNOWN: 'spellsKnown',
         SPELLS_PREPARED: 'spellsPrepared',
      },
      getLocalStorageItem: mockGetLocalStorageItem,
      // Mirrors the real implementation: array passthrough, wrong-type -> []
      getLocalStorageList: vi.fn((key) => {
         const value = mockGetLocalStorageItem(key);
         return Array.isArray(value) ? value : [];
      }),
      setLocalStorageItem: vi.fn(),
      getVersionedStorageKey: vi.fn((baseKey, ruleVersion) => {
         if (ruleVersion === '2024') {
            return `${baseKey}2024`;
         }
         return baseKey;
      }),
   };
});

import { useSpellPersistence } from './useSpellPersistence';
import { getLocalStorageItem, setLocalStorageItem } from '../utils/localStorage';

describe('useSpellPersistence', () => {
   beforeEach(() => {
      vi.clearAllMocks();
      getLocalStorageItem.mockReturnValue(null);
   });

   it('initializes with empty arrays when nothing is stored', () => {
      const { result } = renderHook(() => useSpellPersistence());
      expect(result.current.knownSpells).toEqual([]);
      expect(result.current.preparedSpells).toEqual([]);
   });

   // Read AND write key routing per rule version in one pass: the 2024 lane
   // uses versioned keys, the no-ruleVersion lane falls back to base keys.
   it.each([
      { label: '2024', props: { ruleVersion: '2024' }, knownKey: 'spellsKnown2024', preparedKey: 'spellsPrepared2024' },
      { label: 'no ruleVersion (defaults to 5e)', props: {}, knownKey: 'spellsKnown', preparedKey: 'spellsPrepared' },
   ])('loads and persists the stored lists under the $label storage keys', ({ props, knownKey, preparedKey }) => {
      getLocalStorageItem.mockImplementation((key) => (key === knownKey ? ['fireball'] : null));

      const { result } = renderHook(() => useSpellPersistence(props));

      expect(result.current.knownSpells).toEqual(['fireball']);
      expect(result.current.preparedSpells).toEqual([]);
      expect(getLocalStorageItem).toHaveBeenCalledWith(knownKey);
      expect(getLocalStorageItem).toHaveBeenCalledWith(preparedKey);

      act(() => {
         result.current.addKnown('shield');
      });

      expect(result.current.knownSpells).toEqual(['fireball', 'shield']);
      expect(setLocalStorageItem).toHaveBeenCalledWith(knownKey, ['fireball', 'shield']);
   });

   it('addKnown appends without duplicating; removeKnown deletes', () => {
      const { result } = renderHook(() => useSpellPersistence());

      act(() => {
         result.current.addKnown('fireball');
         result.current.addKnown('fireball');
      });
      expect(result.current.knownSpells).toEqual(['fireball']);

      act(() => {
         result.current.removeKnown('fireball');
      });
      expect(result.current.knownSpells).toEqual([]);
   });

   it('addPrepared appends without duplicating; removePrepared deletes', () => {
      const { result } = renderHook(() => useSpellPersistence());

      act(() => {
         result.current.addPrepared('fireball');
         result.current.addPrepared('fireball');
      });
      expect(result.current.preparedSpells).toEqual(['fireball']);

      act(() => {
         result.current.removePrepared('fireball');
      });
      expect(result.current.preparedSpells).toEqual([]);
   });

   // Regression: bug-localstorage-list-corruption-no-array-guard — the hook
   // must read through getLocalStorageList so a wrong-type stored value (bare
   // string) is rejected at boot and the first mutation writes a clean array,
   // never character-spread garbage. The wrong-type -> [] guard itself is
   // covered in utils/localStorage.test.js; this pins the hook's use of it.
   it('addKnown after a wrong-type boot writes a clean array, not character-spread garbage', () => {
      getLocalStorageItem
         .mockReturnValueOnce('fire-bolt')    // known (wrong-type value)
         .mockReturnValueOnce(null);          // prepared

      const { result } = renderHook(() => useSpellPersistence());
      expect(result.current.knownSpells).toEqual([]);

      act(() => {
         result.current.addKnown('acid-splash');
      });

      expect(result.current.knownSpells).toEqual(['acid-splash']);
      expect(setLocalStorageItem).toHaveBeenCalledWith('spellsKnown', ['acid-splash']);
   });

   // Regression: bug-version-toggle-spells-state-bleed — toggling the rule
   // version mid-session must reload the lists from the newly-active version's
   // keys, and mutations afterward must never write state into the previous
   // version's key (demonstrated data loss: an unrelated 5e edit destroyed
   // spellsKnown2024). End-to-end UI effect is covered by Spells.test.jsx.
   it('rule-version toggle reloads the active version lists and keeps mutations off the old key', () => {
      getLocalStorageItem.mockImplementation((key) => {
         if (key === 'spellsKnown2024') return ['fire-bolt'];
         if (key === 'spellsPrepared2024') return ['fire-bolt'];
         return null;
      });

      const { result, rerender } = renderHook(({ ruleVersion }) => useSpellPersistence({ ruleVersion }), {
         initialProps: { ruleVersion: '2024' },
      });
      expect(result.current.knownSpells).toEqual(['fire-bolt']);
      expect(result.current.preparedSpells).toEqual(['fire-bolt']);

      rerender({ ruleVersion: '5e' });
      expect(result.current.knownSpells).toEqual([]);
      expect(result.current.preparedSpells).toEqual([]);

      act(() => {
         result.current.removeKnown('fire-bolt');
      });

      expect(setLocalStorageItem).toHaveBeenCalledWith('spellsKnown', []);
      const writesTo2024KnownKey = setLocalStorageItem.mock.calls.filter(
         ([key]) => key === 'spellsKnown2024'
      );
      expect(writesTo2024KnownKey).toHaveLength(0);
   });
});
