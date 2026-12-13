// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useHiddenDeepLinkTarget } from './useHiddenDeepLinkTarget';

const items = [
    { index: 'goblin', name: 'Goblin' },
    { index: 'adult-red-dragon', name: 'Adult Red Dragon' },
];

describe('useHiddenDeepLinkTarget', () => {
    it('reports the target when it exists in the data but fails the filter', () => {
        const { result } = renderHook(() =>
            useHiddenDeepLinkTarget('adult-red-dragon', items, (item) => item.index !== 'adult-red-dragon')
        );
        expect(result.current).toEqual(items[1]);
    });

    // Every "nothing to report" path: the target is visible (passes the
    // filter), there is no target, the target is absent from the data, or
    // the lane's items are still loading / empty.
    it.each([
        ['the target passes the filter (is visible)', 'goblin', items, () => true],
        ['there is no target index', '', items, () => false],
        ['the target is not in the data at all', 'nonexistent', items, () => false],
        ['items is null (still loading)', 'goblin', null, () => false],
        ['items is empty', 'goblin', [], () => false],
    ])('returns null when %s', (_label, targetIndex, laneItems, passesFilter) => {
        const { result } = renderHook(() =>
            useHiddenDeepLinkTarget(targetIndex, laneItems, passesFilter)
        );
        expect(result.current).toBeNull();
    });

    // The memo must depend on passesFilter: when a user-initiated reveal
    // flips the predicate, the notice must clear on rerender.
    it('recomputes when the filter changes so a reveal clears the notice', () => {
        let passes = false;
        const { result, rerender } = renderHook(() =>
            useHiddenDeepLinkTarget('goblin', items, () => passes)
        );
        expect(result.current).toEqual(items[0]);

        // Simulate the user-initiated reveal: the predicate now passes.
        passes = true;
        rerender();
        expect(result.current).toBeNull();
    });
});
