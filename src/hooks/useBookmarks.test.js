// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mock the storage module directly — the hook's contract is "use whatever
// getLocalStorageList returns". Array/wrong-type sanitization is the utility's
// job and is covered in src/utils/localStorage.test.js.
const mockGetLocalStorageList = vi.fn(() => []);
const mockSetLocalStorageItem = vi.fn();

vi.mock('../utils/localStorage', () => ({
   getLocalStorageList: (key) => mockGetLocalStorageList(key),
   setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
}));

import { useBookmarks } from './useBookmarks';

describe('useBookmarks', () => {
   beforeEach(() => {
      vi.clearAllMocks();
   });

   it('initializes with an empty bookmarks array', () => {
      const { result } = renderHook(() => useBookmarks('spellsBookmarked'));
      expect(result.current.bookmarked).toEqual([]);
   });

   it('loads bookmarks from storage on mount, keyed by the given key', () => {
      mockGetLocalStorageList.mockReturnValueOnce(['fire-bolt', 'acid-splash']);
      const { result } = renderHook(() => useBookmarks('spellsBookmarked'));
      expect(mockGetLocalStorageList).toHaveBeenCalledWith('spellsBookmarked');
      expect(result.current.bookmarked).toEqual(['fire-bolt', 'acid-splash']);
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
         mockGetLocalStorageList.mockReturnValueOnce(['fire-bolt']);
         const { result } = renderHook(() => useBookmarks('spellsBookmarked'));

         act(() => {
            result.current.toggle('fire-bolt', true);
         });

         expect(result.current.bookmarked).toEqual(['fire-bolt']);
      });

      it('removes a bookmark and persists it', () => {
         mockGetLocalStorageList.mockReturnValueOnce(['fire-bolt']);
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
         mockGetLocalStorageList.mockReturnValueOnce(['fire-bolt']);
         const { result } = renderHook(() => useBookmarks('spellsBookmarked'));
         expect(result.current.isBookmarked('fire-bolt')).toBe(true);
         expect(result.current.isBookmarked('acid-splash')).toBe(false);
      });
   });

   // Regression: bug-version-toggle-spells-state-bleed — a storage key change
   // (a rule version toggle swaps spellsBookmarked <-> spellsBookmarked2024)
   // must reload the list from the newly-active key; otherwise the previous
   // key's list stays in state and the next toggle writes it across into the
   // newly-active key.
   it('reloads from the new key on key change and writes only that key', () => {
      mockGetLocalStorageList.mockImplementation((key) => {
         if (key === 'spellsBookmarked2024') return ['fire-bolt'];
         if (key === 'spellsBookmarked') return ['acid-splash'];
         return [];
      });

      const { result, rerender } = renderHook(({ storageKey }) => useBookmarks(storageKey), {
         initialProps: { storageKey: 'spellsBookmarked2024' },
      });
      expect(result.current.bookmarked).toEqual(['fire-bolt']);

      rerender({ storageKey: 'spellsBookmarked' });
      expect(result.current.bookmarked).toEqual(['acid-splash']);

      act(() => {
         result.current.toggle('magic-stone', true);
      });

      expect(result.current.bookmarked).toEqual(['acid-splash', 'magic-stone']);
      expect(mockSetLocalStorageItem).toHaveBeenCalledWith('spellsBookmarked', [
         'acid-splash',
         'magic-stone',
      ]);
      expect(mockSetLocalStorageItem.mock.calls.filter(([key]) => key === 'spellsBookmarked2024')).toHaveLength(0);
   });
});
