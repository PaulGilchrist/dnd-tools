import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useHiddenDeepLinkTarget } from './useHiddenDeepLinkTarget';

const items = [
    { index: 'goblin', name: 'Goblin' },
    { index: 'adult-red-dragon', name: 'Adult Red Dragon' },
];

describe('useHiddenDeepLinkTarget', () => {
    it('returns the target when it exists in the data but fails the filter', () => {
        const { result } = renderHook(() =>
            useHiddenDeepLinkTarget('adult-red-dragon', items, (item) => item.index !== 'adult-red-dragon')
        );
        expect(result.current).toEqual(items[1]);
    });

    it('returns null when the target passes the filter', () => {
        const { result } = renderHook(() =>
            useHiddenDeepLinkTarget('goblin', items, () => true)
        );
        expect(result.current).toBeNull();
    });

    it('returns null when there is no target index', () => {
        const { result } = renderHook(() =>
            useHiddenDeepLinkTarget('', items, () => false)
        );
        expect(result.current).toBeNull();
    });

    it('returns null when the target is not in the data at all', () => {
        const { result } = renderHook(() =>
            useHiddenDeepLinkTarget('nonexistent', items, () => false)
        );
        expect(result.current).toBeNull();
    });

    it('returns null when items is null', () => {
        const { result } = renderHook(() =>
            useHiddenDeepLinkTarget('goblin', null, () => false)
        );
        expect(result.current).toBeNull();
    });

    it('returns null when items is empty', () => {
        const { result } = renderHook(() =>
            useHiddenDeepLinkTarget('goblin', [], () => false)
        );
        expect(result.current).toBeNull();
    });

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