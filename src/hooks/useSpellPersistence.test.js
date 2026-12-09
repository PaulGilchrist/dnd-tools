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
      // Reset mock to default behavior
      getLocalStorageItem.mockReturnValue(null);
   });

   it('initializes with empty arrays', () => {
      const { result } = renderHook(() => useSpellPersistence());
      expect(result.current.knownSpells).toEqual([]);
      expect(result.current.preparedSpells).toEqual([]);
   });

    it('uses versioned keys for 2024 rule version', () => {
       // The hook calls getLocalStorageItem twice (one per useState initializer).
       getLocalStorageItem
          .mockReturnValueOnce(['fireball2024'])  // useState - known
          .mockReturnValueOnce(null);              // useState - prepared

       const { result } = renderHook(() => useSpellPersistence({ ruleVersion: '2024' }));
       expect(result.current.knownSpells).toEqual(['fireball2024']);
       expect(getLocalStorageItem).toHaveBeenNthCalledWith(1, 'spellsKnown2024');
       expect(getLocalStorageItem).toHaveBeenNthCalledWith(2, 'spellsPrepared2024');
    });

    it('uses base keys for 5e rule version', () => {
       getLocalStorageItem
          .mockReturnValueOnce(['fireball'])  // useState - known
          .mockReturnValueOnce(null);          // useState - prepared

       const { result } = renderHook(() => useSpellPersistence({ ruleVersion: '5e' }));
       expect(result.current.knownSpells).toEqual(['fireball']);
       expect(getLocalStorageItem).toHaveBeenNthCalledWith(1, 'spellsKnown');
       expect(getLocalStorageItem).toHaveBeenNthCalledWith(2, 'spellsPrepared');
    });

    it('defaults to 5e keys when no ruleVersion provided', () => {
       getLocalStorageItem
          .mockReturnValueOnce(['fireball'])  // useState - known
          .mockReturnValueOnce(null);          // useState - prepared

       const { result } = renderHook(() => useSpellPersistence());
       expect(result.current.knownSpells).toEqual(['fireball']);
       expect(getLocalStorageItem).toHaveBeenNthCalledWith(1, 'spellsKnown');
       expect(getLocalStorageItem).toHaveBeenNthCalledWith(2, 'spellsPrepared');
    });

    it('loads known spells from localStorage on mount', () => {
       getLocalStorageItem
          .mockReturnValueOnce(['fireball', 'magic-missile'])  // useState - known
          .mockReturnValueOnce(null);                           // useState - prepared

       const { result } = renderHook(() => useSpellPersistence());
       expect(result.current.knownSpells).toEqual(['fireball', 'magic-missile']);
    });

    it('loads prepared spells from localStorage on mount', () => {
       getLocalStorageItem
          .mockReturnValueOnce(null)                // useState - known
          .mockReturnValueOnce(['fireball']);       // useState - prepared

       const { result } = renderHook(() => useSpellPersistence());
       expect(result.current.preparedSpells).toEqual(['fireball']);
    });

   describe('saveKnown', () => {
      it('saves known spell indices to localStorage', () => {
         const { result } = renderHook(() => useSpellPersistence());

         const spellsList = [
            { index: 'fireball', known: true },
            { index: 'magic-missile', known: false },
            { index: 'shield', known: true },
         ];

         act(() => {
            result.current.saveKnown(spellsList);
         });

         expect(setLocalStorageItem).toHaveBeenCalledWith(
            'spellsKnown',
            ['fireball', 'shield']
         );
      });

      it('returns the saved known spells', () => {
         const { result } = renderHook(() => useSpellPersistence());

         const spellsList = [
            { index: 'fireball', known: true },
         ];

         let saved;
         act(() => {
            saved = result.current.saveKnown(spellsList);
         });

         expect(saved).toEqual(['fireball']);
      });
   });

   describe('savePrepared', () => {
      it('saves prepared spell indices to localStorage', () => {
         const { result } = renderHook(() => useSpellPersistence());

         const spellsList = [
            { index: 'fireball', prepared: true },
            { index: 'magic-missile', prepared: false },
            { index: 'shield', prepared: true },
         ];

         act(() => {
            result.current.savePrepared(spellsList);
         });

         expect(setLocalStorageItem).toHaveBeenCalledWith(
            'spellsPrepared',
            ['fireball', 'shield']
         );
      });
   });

   describe('updateKnown', () => {
      it('adds spell to known list', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.updateKnown('fireball', true);
         });

         expect(result.current.knownSpells).toContain('fireball');
         expect(setLocalStorageItem).toHaveBeenCalledWith(
            'spellsKnown',
            ['fireball']
         );
      });

      it('removes spell from known list', () => {
         const { result } = renderHook(() => useSpellPersistence());

         // First add it
         act(() => {
            result.current.updateKnown('fireball', true);
         });

         // Then remove it
         act(() => {
            result.current.updateKnown('fireball', false);
         });

         expect(result.current.knownSpells).not.toContain('fireball');
      });

      it('returns the updated known spells', () => {
         const { result } = renderHook(() => useSpellPersistence());

         let updated;
         act(() => {
            updated = result.current.updateKnown('fireball', true);
         });

         expect(updated).toContain('fireball');
      });
   });

   describe('updatePrepared', () => {
      it('adds spell to prepared list', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.updatePrepared('fireball', true);
         });

         expect(result.current.preparedSpells).toContain('fireball');
      });

      it('removes spell from prepared list', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.updatePrepared('fireball', true);
         });
         act(() => {
            result.current.updatePrepared('fireball', false);
         });

         expect(result.current.preparedSpells).not.toContain('fireball');
      });
   });

   describe('addKnown', () => {
      it('adds spell to known list', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.addKnown('fireball');
         });

         expect(result.current.knownSpells).toContain('fireball');
      });

      it('does not duplicate if spell already known', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.addKnown('fireball');
            result.current.addKnown('fireball');
         });

         expect(result.current.knownSpells).toEqual(['fireball']);
      });
   });

   describe('removeKnown', () => {
      it('removes spell from known list', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.addKnown('fireball');
            result.current.removeKnown('fireball');
         });

         expect(result.current.knownSpells).not.toContain('fireball');
      });
   });

   describe('addPrepared', () => {
      it('adds spell to prepared list', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.addPrepared('fireball');
         });

         expect(result.current.preparedSpells).toContain('fireball');
      });

      it('does not duplicate if spell already prepared', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.addPrepared('fireball');
            result.current.addPrepared('fireball');
         });

         expect(result.current.preparedSpells).toEqual(['fireball']);
      });
   });

   describe('removePrepared', () => {
      it('removes spell from prepared list', () => {
         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.addPrepared('fireball');
            result.current.removePrepared('fireball');
         });

         expect(result.current.preparedSpells).not.toContain('fireball');
      });
   });

   // Regression: bug-localstorage-list-corruption-no-array-guard — a wrong-type
   // stored value (bare JSON string, hand-edited or foreign-app-written) must be
   // rejected at read time, never character-spread into the list on first mutation.
   describe('wrong-type localStorage values', () => {
      it('initializes with an empty array when the stored known spells value is a bare string', () => {
         getLocalStorageItem
            .mockReturnValueOnce('fire-bolt')   // useState - known (wrong-type value)
            .mockReturnValueOnce(null);          // useState - prepared

         const { result } = renderHook(() => useSpellPersistence());
         expect(result.current.knownSpells).toEqual([]);
      });

      it('initializes with an empty array when the stored prepared spells value is a bare string', () => {
         getLocalStorageItem
            .mockReturnValueOnce(null)           // useState - known
            .mockReturnValueOnce('fire-bolt');   // useState - prepared (wrong-type value)

         const { result } = renderHook(() => useSpellPersistence());
         expect(result.current.preparedSpells).toEqual([]);
      });

      it('addKnown after a wrong-type boot writes a clean array, not character-spread garbage', () => {
         getLocalStorageItem
            .mockReturnValueOnce('fire-bolt')    // useState - known (wrong-type value)
            .mockReturnValueOnce(null);           // useState - prepared

         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.addKnown('acid-splash');
         });

         expect(result.current.knownSpells).toEqual(['acid-splash']);
         expect(setLocalStorageItem).toHaveBeenCalledWith('spellsKnown', ['acid-splash']);
      });

      it('addPrepared after a wrong-type boot writes a clean array, not character-spread garbage', () => {
         getLocalStorageItem
            .mockReturnValueOnce(null)           // useState - known
            .mockReturnValueOnce('fire-bolt');   // useState - prepared (wrong-type value)

         const { result } = renderHook(() => useSpellPersistence());

         act(() => {
            result.current.addPrepared('acid-splash');
         });

         expect(result.current.preparedSpells).toEqual(['acid-splash']);
         expect(setLocalStorageItem).toHaveBeenCalledWith('spellsPrepared', ['acid-splash']);
      });
   });
});
