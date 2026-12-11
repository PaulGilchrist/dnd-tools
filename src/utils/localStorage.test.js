import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
   LOCAL_STORAGE_KEYS,
   getLocalStorageItem,
   getLocalStorageList,
   sanitizeFilter,
   savedFilterNeedsRewrite,
   setLocalStorageItem,
   removeLocalStorageItem,
   setLocalStorageString,
   getLocalStorageString,
} from './localStorage';

// Mock localStorage for testing
const createLocalStorageMock = () => {
   let store = {};
   return {
      getItem: vi.fn((key) => store[key] || null),
      setItem: vi.fn((key, value) => {
         store[key] = value;
      }),
      removeItem: vi.fn((key) => {
         delete store[key];
      }),
      clear: vi.fn(() => {
         store = {};
      }),
   };
};

let mockLocalStorage;

beforeEach(() => {
   mockLocalStorage = createLocalStorageMock();
   Object.defineProperty(window, 'localStorage', {
      value: mockLocalStorage,
      writable: true,
   });
});

describe('localStorage utilities', () => {
   beforeEach(() => {
      localStorage.clear();
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});
   });

   afterEach(() => {
      vi.restoreAllMocks();
   });

   describe('LOCAL_STORAGE_KEYS', () => {
      it('has all expected keys', () => {
         expect(LOCAL_STORAGE_KEYS.MONSTERS_BOOKMARKED).toBe('monstersBookmarked');
         expect(LOCAL_STORAGE_KEYS.MONSTER_FILTER).toBe('monsterFilter');
         expect(LOCAL_STORAGE_KEYS.SPELL_FILTER).toBe('spellFilter');
         // Unsuffixed shared-dataset lane key (renders under either rule version)
         expect(LOCAL_STORAGE_KEYS.MANEUVERS_FILTER).toBe('maneuversFilter');
      });
   });

   describe('getLocalStorageItem', () => {
      it('returns null when key does not exist', () => {
         expect(getLocalStorageItem('nonexistent')).toBeNull();
      });

      it('returns parsed JSON value when key exists', () => {
         localStorage.setItem('test', JSON.stringify({ foo: 'bar' }));
         expect(getLocalStorageItem('test')).toEqual({ foo: 'bar' });
      });

      // Corrupt-read guard logs at WARN, not ERROR (2026-12-11 log-level polish):
      // the state is expected-and-self-healing — the guard returns null, the lane
      // renders defaults, and the mount rewrite converges the key — matching the
      // sibling guarded paths (getLocalStorageList / sanitizeFilter warn). ERROR
      // would trip automated console monitors on a recoverable state.
      it('returns null when JSON parse fails, warning and naming the key', () => {
         localStorage.setItem('test', 'invalid json');
         expect(getLocalStorageItem('test')).toBeNull();
         expect(console.warn).toHaveBeenCalledWith(
            expect.stringContaining('test'),
            expect.any(Error)
         );
         expect(console.error).not.toHaveBeenCalled();
      });

      it('returns null when localStorage throws, warning instead of erroring', () => {
         vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
            throw new Error('Storage error');
         });
         expect(getLocalStorageItem('test')).toBeNull();
         expect(console.warn).toHaveBeenCalled();
         expect(console.error).not.toHaveBeenCalled();
      });
   });

   describe('getLocalStorageList', () => {
      it('returns empty array when key does not exist', () => {
         expect(getLocalStorageList('nonexistent')).toEqual([]);
      });

      it('returns the stored array unchanged', () => {
         localStorage.setItem('test', JSON.stringify(['fire-bolt', 'acid-splash']));
         expect(getLocalStorageList('test')).toEqual(['fire-bolt', 'acid-splash']);
      });

      it('returns empty array for a bare JSON string value and warns', () => {
         vi.spyOn(console, 'warn').mockImplementation(() => {});
         localStorage.setItem('test', JSON.stringify('fire-bolt'));
         expect(getLocalStorageList('test')).toEqual([]);
         expect(console.warn).toHaveBeenCalledWith(
            expect.stringContaining('does not hold an array')
         );
      });

      it('returns empty array for a number value and warns', () => {
         vi.spyOn(console, 'warn').mockImplementation(() => {});
         localStorage.setItem('test', '42');
         expect(getLocalStorageList('test')).toEqual([]);
         expect(console.warn).toHaveBeenCalled();
      });

      it('returns empty array for an object value and warns', () => {
         vi.spyOn(console, 'warn').mockImplementation(() => {});
         localStorage.setItem('test', JSON.stringify({ 0: 'fire-bolt', length: 1 }));
         expect(getLocalStorageList('test')).toEqual([]);
         expect(console.warn).toHaveBeenCalled();
      });

      it('returns empty array when JSON parse fails', () => {
         localStorage.setItem('test', 'invalid json');
         expect(getLocalStorageList('test')).toEqual([]);
      });
   });

   describe('sanitizeFilter', () => {
      const DEFAULTS = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All' };

      beforeEach(() => {
         vi.spyOn(console, 'warn').mockImplementation(() => {});
      });

      it('returns defaults when saved is null or undefined', () => {
         expect(sanitizeFilter(DEFAULTS, null)).toEqual(DEFAULTS);
         expect(sanitizeFilter(DEFAULTS, undefined)).toEqual(DEFAULTS);
      });

      it('copies type-correct saved values and fills missing/null fields with defaults', () => {
         const saved = { castingTime: 'Action', class: null, levelMin: 2, name: 'fire' };
         expect(sanitizeFilter(DEFAULTS, saved)).toEqual({
            castingTime: 'Action',
            class: 'All',
            levelMin: 2,
            levelMax: 9,
            name: 'fire',
            status: 'All',
         });
      });

      it('drops stale keys that are not in defaults', () => {
         const saved = { ...DEFAULTS, environment: 'Underground' };
         const result = sanitizeFilter(DEFAULTS, saved);
         expect(result).not.toHaveProperty('environment');
      });

      // Regression (2026-12-10): wrong-typed fields (hand-edited or foreign-app
      // writes on the shared origin) used to pass through unchecked — lane
      // predicates called .toLowerCase()/.includes() on numbers/objects and
      // threw TypeErrors into the ErrorBoundary, stickily ("Try again" reloaded
      // the same corrupt value). See
      // .opencode/plans/resolved/bug-corrupt-filter-field-types-crash-lanes.md.
      it('repairs wrong-typed values to their type-appropriate defaults', () => {
         const saved = { castingTime: 'All', class: 'All', levelMin: 'abc', levelMax: {}, name: 123, status: 'All' };
         expect(sanitizeFilter(DEFAULTS, saved)).toEqual(DEFAULTS);
      });

      it('repairs wrong-typed values per key, keeping the type-correct ones', () => {
         const saved = { castingTime: 42, class: 'All', levelMin: 'abc', levelMax: 9, name: '', status: ['Known'] };
         expect(sanitizeFilter(DEFAULTS, saved)).toEqual({
            castingTime: 'All', // number against a string default
            class: 'All',
            levelMin: 0, // non-numeric string against a number default
            levelMax: 9,
            name: '',
            status: 'All', // array against a string default
         });
      });

      it('rejects non-finite numbers (NaN/Infinity) for number defaults', () => {
         // NaN is reachable without JSON: paramsToFilter does Number('abc')
         expect(sanitizeFilter(DEFAULTS, { ...DEFAULTS, levelMin: NaN })).toEqual(DEFAULTS);
         expect(sanitizeFilter(DEFAULTS, { ...DEFAULTS, levelMax: Infinity })).toEqual(DEFAULTS);
      });

      it("keeps '' for number defaults — the cleared-numeric-input sentinel", () => {
         // The monster CR/XP inputs persist '' when the field is cleared (the
         // 2026-12-09 parseInt fix) and consumers map '' to their default;
         // sanitizeFilter must not clobber that sentinel.
         const monsterDefaults = { challengeRatingMin: 0, xpMax: 150000, name: '' };
         const result = sanitizeFilter(monsterDefaults, { challengeRatingMin: '', xpMax: '', name: '' });
         expect(result.challengeRatingMin).toBe('');
         expect(result.xpMax).toBe('');
      });

      it('warns once listing the repaired keys, and stays silent for a clean filter', () => {
         sanitizeFilter(DEFAULTS, { ...DEFAULTS, name: 123, levelMin: 'abc' });
         expect(console.warn).toHaveBeenCalledTimes(1);
         expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('name'));
         expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('levelMin'));

         console.warn.mockClear();
         sanitizeFilter(DEFAULTS, { ...DEFAULTS, name: 'fire' });
         expect(console.warn).not.toHaveBeenCalled();
      });
   });

   // Regression (2026-12-10): bug-corrupt-filter-no-mount-rewrite-write-through-lanes —
   // the write-through lanes (equipment, 2024 feats) repair corrupt saved filters
   // in memory but never rewrote them back to localStorage on mount, so the corrupt
   // value persisted across reloads. savedFilterNeedsRewrite is the comparison the
   // mount-time write gates on: it must flag every load-time normalization
   // (sanitizeFilter repair, null-fill, missing/stale keys) and stay false for an
   // already-clean value (compare-before-write keeps the rewrite idempotent).
   describe('savedFilterNeedsRewrite', () => {
      const DEFAULTS = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All' };

      it('returns true when nothing is saved yet', () => {
         expect(savedFilterNeedsRewrite(null, DEFAULTS)).toBe(true);
         expect(savedFilterNeedsRewrite(undefined, DEFAULTS)).toBe(true);
      });

      it('returns true for a wrong-typed saved value (the sanitizeFilter repair case)', () => {
         const saved = { castingTime: 'All', class: 'All', levelMin: 'abc', levelMax: {}, name: 123, status: 'All' };
         expect(savedFilterNeedsRewrite(saved, sanitizeFilter(DEFAULTS, saved))).toBe(true);
      });

      it('returns true for null-filled or missing saved fields', () => {
         expect(savedFilterNeedsRewrite({ ...DEFAULTS, class: null }, DEFAULTS)).toBe(true);
         const { levelMax: _levelMax, ...withoutLevelMax } = DEFAULTS;
         expect(savedFilterNeedsRewrite(withoutLevelMax, DEFAULTS)).toBe(true);
      });

      it('returns true when the saved value carries stale keys sanitizeFilter dropped', () => {
         expect(savedFilterNeedsRewrite({ ...DEFAULTS, environment: 'Underground' }, DEFAULTS)).toBe(true);
      });

      it('returns true for non-object saved values (hand-edited JSON)', () => {
         expect(savedFilterNeedsRewrite(5, DEFAULTS)).toBe(true);
         expect(savedFilterNeedsRewrite('abc', DEFAULTS)).toBe(true);
         expect(savedFilterNeedsRewrite([], DEFAULTS)).toBe(true);
      });

      it('returns false for an already-clean saved value — the rewrite stays idempotent', () => {
         expect(savedFilterNeedsRewrite({ ...DEFAULTS }, DEFAULTS)).toBe(false);
         // Key order must not matter (JSON.parse preserves insertion order)
         const reordered = { status: 'All', name: '', levelMax: 9, levelMin: 0, class: 'All', castingTime: 'All' };
         expect(savedFilterNeedsRewrite(reordered, DEFAULTS)).toBe(false);
         // A legitimate non-default filter is converged, not "repaired"
         expect(savedFilterNeedsRewrite({ ...DEFAULTS, name: 'fire' }, { ...DEFAULTS, name: 'fire' })).toBe(false);
      });
   });

   describe('setLocalStorageItem', () => {
      it('stores value as JSON', () => {
         setLocalStorageItem('test', { foo: 'bar' });
         expect(JSON.parse(localStorage.getItem('test'))).toEqual({ foo: 'bar' });
      });

      it('handles localStorage errors gracefully', () => {
         vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
            throw new Error('Quota exceeded');
         });
         expect(() => setLocalStorageItem('test', 'value')).not.toThrow();
      });
   });

   describe('removeLocalStorageItem', () => {
      it('removes item from localStorage', () => {
         localStorage.setItem('test', 'value');
         removeLocalStorageItem('test');
         expect(localStorage.getItem('test')).toBeNull();
      });

      it('handles localStorage errors gracefully', () => {
         vi.spyOn(localStorage, 'removeItem').mockImplementation(() => {
            throw new Error('Storage error');
         });
         expect(() => removeLocalStorageItem('test')).not.toThrow();
      });
   });

   describe('setLocalStorageString', () => {
      it('stores string value directly', () => {
         setLocalStorageString('test', 'hello world');
         expect(localStorage.getItem('test')).toBe('hello world');
      });

      it('handles localStorage errors gracefully', () => {
         vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
            throw new Error('Quota exceeded');
         });
         expect(() => setLocalStorageString('test', 'value')).not.toThrow();
      });
   });

   describe('getLocalStorageString', () => {
      it('returns string value', () => {
         localStorage.setItem('test', 'hello world');
         expect(getLocalStorageString('test')).toBe('hello world');
      });

      it('returns null when key does not exist', () => {
         expect(getLocalStorageString('nonexistent')).toBeNull();
      });

      it('handles localStorage errors gracefully', () => {
         vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
            throw new Error('Storage error');
         });
         expect(getLocalStorageString('test')).toBeNull();
      });
   });
});
