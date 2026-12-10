import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();

vi.mock('../utils/localStorage', () => ({
   LOCAL_STORAGE_KEYS: {
      MONSTERS_BOOKMARKED: 'monstersBookmarked',
   },
   getLocalStorageItem: () => mockGetLocalStorageItem(),
   // Mirrors the real implementation: array passthrough, wrong-type -> []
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

   it('initializes with empty bookmarks array', () => {
      const { result } = renderHook(() => useMonsterBookmarks());
      expect(result.current.monstersBookmarked).toEqual([]);
   });

   it('loads bookmarks from localStorage on mount', () => {
      const savedBookmarks = ['goblin', 'orc'];
      mockGetLocalStorageItem.mockReturnValueOnce(savedBookmarks);
      const { result } = renderHook(() => useMonsterBookmarks());
      expect(result.current.monstersBookmarked).toEqual(savedBookmarks);
   });

   describe('updateMonstersWithBookmarks', () => {
      it('returns empty array when monsters data is empty', () => {
         const { result } = renderHook(() => useMonsterBookmarks());
         const updated = result.current.updateMonstersWithBookmarks([]);
         expect(updated).toEqual([]);
      });

      it('returns empty array when monsters data is null', () => {
         const { result } = renderHook(() => useMonsterBookmarks());
         const updated = result.current.updateMonstersWithBookmarks(null);
         expect(updated).toEqual([]);
      });

      it('adds bookmarked property to monsters', () => {
         const { result } = renderHook(() => useMonsterBookmarks());
         act(() => {
            result.current.handleBookmarkChange('goblin', true);
         });

         const monsters = [
            { index: 'goblin', name: 'Goblin' },
            { index: 'orc', name: 'Orc' },
         ];

         const updated = result.current.updateMonstersWithBookmarks(monsters);
         expect(updated[0].bookmarked).toBe(true);
         expect(updated[1].bookmarked).toBe(false);
      });
   });

   describe('handleBookmarkChange', () => {
      it('adds bookmark when isBookmarked is true', () => {
         const { result } = renderHook(() => useMonsterBookmarks());

         act(() => {
            result.current.handleBookmarkChange('goblin', true);
         });

         expect(result.current.monstersBookmarked).toContain('goblin');
         expect(mockSetLocalStorageItem).toHaveBeenCalled();
      });

      it('removes bookmark when isBookmarked is false', () => {
         const { result } = renderHook(() => useMonsterBookmarks());

         act(() => {
            result.current.handleBookmarkChange('goblin', true);
            result.current.handleBookmarkChange('goblin', false);
         });

         expect(result.current.monstersBookmarked).not.toContain('goblin');
      });
   });

   describe('saveBookmark', () => {
      it('saves current bookmarks to localStorage', () => {
         const { result } = renderHook(() => useMonsterBookmarks());

         // Set up bookmarks directly via state
         act(() => {
            result.current.handleBookmarkChange('goblin', true);
         });

         // Verify state was updated
         expect(result.current.monstersBookmarked).toContain('goblin');

         // Clear mock calls from handleBookmarkChange
         mockSetLocalStorageItem.mockClear();

         act(() => {
            result.current.saveBookmark();
         });

         expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'monstersBookmarked',
            ['goblin']
         );
      });
   });

    describe('storage key', () => {
       it('uses the bookmarked storage key', () => {
          const { result } = renderHook(() => useMonsterBookmarks());

          act(() => {
             result.current.handleBookmarkChange('goblin', true);
          });

          expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
             'monstersBookmarked',
             ['goblin']
          );
       });
    });

   describe('stale closure fix', () => {
      it('writes the computed value to localStorage, not the stale closure value', () => {
         // Start with existing bookmarks in state
         mockGetLocalStorageItem.mockReturnValueOnce(['existing']);
         const { result } = renderHook(() => useMonsterBookmarks());
         expect(result.current.monstersBookmarked).toEqual(['existing']);

         mockSetLocalStorageItem.mockClear();

         // Add a new bookmark - the computed value should include BOTH
         // existing and new, proving we write the computed result not stale state
         act(() => {
            result.current.handleBookmarkChange('goblin', true);
         });

         // localStorage should receive the computed array with both entries
         expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'monstersBookmarked',
            ['existing', 'goblin']
         );
      });
   });

   // Regression: bug-localstorage-list-corruption-no-array-guard — a wrong-type
   // stored value (bare JSON string) must be rejected at read time, never
   // character-spread into the bookmarks list on first mutation.
   describe('wrong-type localStorage values', () => {
      it('initializes with an empty array when the stored bookmarks value is a bare string', () => {
         mockGetLocalStorageItem.mockReturnValueOnce('goblin');
         const { result } = renderHook(() => useMonsterBookmarks());
         expect(result.current.monstersBookmarked).toEqual([]);
      });

      it('handleBookmarkChange after a wrong-type boot writes a clean array, not character-spread garbage', () => {
         mockGetLocalStorageItem.mockReturnValueOnce('goblin');
         const { result } = renderHook(() => useMonsterBookmarks());

         act(() => {
            result.current.handleBookmarkChange('orc', true);
         });

         expect(result.current.monstersBookmarked).toEqual(['orc']);
         expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
            'monstersBookmarked',
            ['orc']
         );
      });
   });
});
