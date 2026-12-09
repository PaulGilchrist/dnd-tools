import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();

vi.mock('../utils/localStorage', () => ({
   // Mirrors the real implementation: array passthrough, wrong-type -> []
   getLocalStorageList: (key) => {
      const value = mockGetLocalStorageItem(key);
      return Array.isArray(value) ? value : [];
   },
   setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
}));

import { useBookmarks } from './useBookmarks';

describe('useBookmarks', () => {
   beforeEach(() => {
      vi.clearAllMocks();
   });

   it('initializes with empty bookmarks array', () => {
      const { result } = renderHook(() => useBookmarks('spellsBookmarked'));
      expect(result.current.bookmarked).toEqual([]);
   });

   it('loads bookmarks from localStorage on mount', () => {
      const savedBookmarks = ['fire-bolt', 'acid-splash'];
      mockGetLocalStorageItem.mockReturnValueOnce(savedBookmarks);
      const { result } = renderHook(() => useBookmarks('spellsBookmarked'));
      expect(result.current.bookmarked).toEqual(savedBookmarks);
   });

   describe('toggle', () => {
      it('adds a bookmark and persists it', () => {
         const { result } = renderHook(() => useBookmarks('spellsBookmarked'));

         act(() => {
            result.current.toggle('fire-bolt', true);
         });

         expect(result.current.bookmarked).toEqual(['fire-bolt']);
         expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'spellsBookmarked',
            ['fire-bolt']
         );
      });

      it('does not duplicate an existing bookmark', () => {
         mockGetLocalStorageItem.mockReturnValueOnce(['fire-bolt']);
         const { result } = renderHook(() => useBookmarks('spellsBookmarked'));

         act(() => {
            result.current.toggle('fire-bolt', true);
         });

         expect(result.current.bookmarked).toEqual(['fire-bolt']);
      });

      it('removes a bookmark and persists it', () => {
         mockGetLocalStorageItem.mockReturnValueOnce(['fire-bolt']);
         const { result } = renderHook(() => useBookmarks('spellsBookmarked'));

         act(() => {
            result.current.toggle('fire-bolt', false);
         });

         expect(result.current.bookmarked).toEqual([]);
         expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'spellsBookmarked',
            []
         );
      });
   });

   describe('isBookmarked', () => {
      it('returns true for bookmarked indexes and false otherwise', () => {
         mockGetLocalStorageItem.mockReturnValueOnce(['fire-bolt']);
         const { result } = renderHook(() => useBookmarks('spellsBookmarked'));
         expect(result.current.isBookmarked('fire-bolt')).toBe(true);
         expect(result.current.isBookmarked('acid-splash')).toBe(false);
      });
   });

   // Regression: bug-localstorage-list-corruption-no-array-guard — a wrong-type
   // stored value (bare JSON string) must be rejected at read time, never
   // character-spread into the bookmarks list on first toggle.
   describe('wrong-type localStorage values', () => {
      it('initializes with an empty array when the stored bookmarks value is a bare string', () => {
         mockGetLocalStorageItem.mockReturnValueOnce('fire-bolt');
         const { result } = renderHook(() => useBookmarks('spellsBookmarked'));
         expect(result.current.bookmarked).toEqual([]);
      });

      it('toggle after a wrong-type boot writes a clean array, not character-spread garbage', () => {
         mockGetLocalStorageItem.mockReturnValueOnce('fire-bolt');
         const { result } = renderHook(() => useBookmarks('spellsBookmarked'));

         act(() => {
            result.current.toggle('acid-splash', true);
         });

         expect(result.current.bookmarked).toEqual(['acid-splash']);
         expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'spellsBookmarked',
            ['acid-splash']
         );
      });
   });

   // Regression: bug-version-toggle-spells-state-bleed — a storage key change
   // (a rule version toggle swaps spellsBookmarked <-> spellsBookmarked2024)
   // must reload the bookmarked list from the newly-active key. Before the
   // fix the previous key's list stayed in state and the next toggle wrote
   // it across into the other version's key.
   describe('storage key change reloads the list', () => {
      it('reloads bookmarks from the new key when the storage key changes', () => {
         mockGetLocalStorageItem.mockImplementation((key) => {
            if (key === 'spellsBookmarked2024') return ['fire-bolt'];
            if (key === 'spellsBookmarked') return ['acid-splash'];
            return null;
         });

         const { result, rerender } = renderHook(({ storageKey }) => useBookmarks(storageKey), {
            initialProps: { storageKey: 'spellsBookmarked2024' },
         });
         expect(result.current.bookmarked).toEqual(['fire-bolt']);

         rerender({ storageKey: 'spellsBookmarked' });
         expect(result.current.bookmarked).toEqual(['acid-splash']);
      });

      it('toggle after a key change writes only the new key', () => {
         mockGetLocalStorageItem.mockImplementation(() => null);

         const { result, rerender } = renderHook(({ storageKey }) => useBookmarks(storageKey), {
            initialProps: { storageKey: 'spellsBookmarked2024' },
         });

         act(() => {
            result.current.toggle('fire-bolt', true);
         });

         rerender({ storageKey: 'spellsBookmarked' });

         act(() => {
            result.current.toggle('acid-splash', true);
         });

         expect(mockSetLocalStorageItem).toHaveBeenCalledWith('spellsBookmarked', ['acid-splash']);
         const writesTo2024Key = mockSetLocalStorageItem.mock.calls.filter(
            ([key]) => key === 'spellsBookmarked2024'
         );
         expect(writesTo2024Key).toHaveLength(1);
      });
   });
});