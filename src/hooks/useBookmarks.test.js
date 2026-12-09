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
});