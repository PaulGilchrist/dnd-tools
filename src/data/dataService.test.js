// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { sort, handleError } from './dataService';

describe('dataService', () => {
    describe('sort', () => {
        it('sorts array by property name ascending', () => {
            const arr = [{ name: 'Charlie' }, { name: 'Alice' }, { name: 'Bob' }];
            sort(arr, 'name');
            expect(arr.map((o) => o.name)).toEqual(['Alice', 'Bob', 'Charlie']);
        });

        it('sorts array by property name descending', () => {
            const arr = [{ name: 'Alice' }, { name: 'Charlie' }, { name: 'Bob' }];
            sort(arr, 'name', true);
            expect(arr.map((o) => o.name)).toEqual(['Charlie', 'Bob', 'Alice']);
        });

        it('sorts numeric properties numerically (not lexicographically)', () => {
            const arr = [{ level: 100 }, { level: 9 }, { level: 10 }];
            sort(arr, 'level');
            expect(arr.map((o) => o.level)).toEqual([9, 10, 100]);
        });

        it('no-ops safely for invalid input (null array or missing property)', () => {
            expect(() => sort(null, 'name')).not.toThrow();
            const arr = [{ name: 'Alice' }];
            expect(() => sort(arr, null)).not.toThrow();
            expect(arr).toEqual([{ name: 'Alice' }]);
        });
    });

    describe('handleError', () => {
        it('logs the error to console and re-throws it', () => {
            const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const error = new Error('Test error');
            expect(() => handleError(error)).toThrow(error);
            expect(consoleSpy).toHaveBeenCalledWith(error);
            consoleSpy.mockRestore();
        });
    });
});