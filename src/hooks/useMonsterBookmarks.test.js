// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();

vi.mock('../utils/localStorage', () => ({
   LOCAL_STORAGE_KEYS: {
      MONSTERS_BOOKMARKED: 'monstersBookmarked',
   },
   getLocalStorageItem: () => mockGetLocalStorageItem(),
   getLocalStorageList: (key) => {
      const value = mockGetLocalStorageItem(key);
      return Array.isArray(value) ? value : [];
   },
   setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
   getVersionedStorageKey: (baseKey, ruleVersion) => {
      if (ruleVersion === '2024') {
         return `${baseKey}2024`;
      }
      return baseKey;
   },
}));

import { useMonsterBookmarks } from './useMonsterBookmarks';

describe('useMonsterBookmarks', () => {
   beforeEach(() => {
      vi.clearAllMocks();
   });

   it.each([
      ['nothing stored', null, []],
      ['a stored bookmarks array', ['goblin', 'orc'], ['goblin', 'orc']],
   ])('initializes state from localStorage: %s', (_label, stored, expected) => {
      mockGetLocalStorageItem.mockReturnValueOnce(stored);
      const { result } = renderHook(() => useMonsterBookmarks());
      expect(result.current.monstersBookmarked).toEqual(expected);
   });

   describe('updateMonstersWithBookmarks', () => {
      it.each([
         ['null', null],
         ['an empty array', []],
      ])('returns [] when monsters data is %s', (_label, monstersData) => {
         const { result } = renderHook(() => useMonsterBookmarks());
         expect(result.current.updateMonstersWithBookmarks(monstersData)).toEqual([]);
      });

      it('flags bookmarked monsters true and the rest false', () => {
         const { result } = renderHook(() => useMonsterBookmarks());
         act(() => {
            result.current.handleBookmarkChange('goblin', true);
         });

         const updated = result.current.updateMonstersWithBookmarks([
            { index: 'goblin', name: 'Goblin' },
            { index: 'orc', name: 'Orc' },
         ]);
         expect(updated[0].bookmarked).toBe(true);
         expect(updated[1].bookmarked).toBe(false);
      });
   });

   describe('handleBookmarkChange', () => {
      it('adds a bookmark to state and persists the new list', () => {
         const { result } = renderHook(() => useMonsterBookmarks());

         act(() => {
            result.current.handleBookmarkChange('goblin', true);
         });

         expect(result.current.monstersBookmarked).toContain('goblin');
         expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'monstersBookmarked',
            ['goblin']
         );
      });

      it('removes a bookmark when toggled off', () => {
         const { result } = renderHook(() => useMonsterBookmarks());

         act(() => {
            result.current.handleBookmarkChange('goblin', true);
            result.current.handleBookmarkChange('goblin', false);
         });

         expect(result.current.monstersBookmarked).not.toContain('goblin');
      });
   });

   // Regression: the write must use the newly computed array, not the
   // value captured in the render closure — otherwise a second bookmark
   // would overwrite the first in localStorage.
   it('persists the computed list including previously stored bookmarks', () => {
      mockGetLocalStorageItem.mockReturnValueOnce(['existing']);
      const { result } = renderHook(() => useMonsterBookmarks());
      expect(result.current.monstersBookmarked).toEqual(['existing']);

      mockSetLocalStorageItem.mockClear();

      act(() => {
         result.current.handleBookmarkChange('goblin', true);
      });

      expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
         'monstersBookmarked',
         ['existing', 'goblin']
      );
   });
});
