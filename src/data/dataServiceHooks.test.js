import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useDataCache } from './dataServiceHooks';
import { __clearCache } from './dataServiceUtils.js';

// fetchAndCache is the shared data-cache layer (single export) — full
// replacement is safe here; the real module is pure caching around fetch.
vi.mock('./dataServiceCore', () => ({
    fetchAndCache: vi.fn(),
}));

const { fetchAndCache } = await import('./dataServiceCore');

// Regression: bug-data-fetch-failure-silent-empty-state — the hook's `error`
// state had no setter and the catch swallowed fetch failures, so lanes
// received { data: null, loading: false, error: null } forever and rendered
// their empty-result UI for what was actually a load failure.
describe('useDataCache', () => {
    const KEY = 'testDataset';
    const URL = 'http://localhost/test-dataset.json';

    beforeEach(() => {
        vi.clearAllMocks();
        __clearCache();
    });

    it('surfaces a failed fetch as error instead of swallowing it', async () => {
        const failure = new Error('HTTP error! status: 404');
        fetchAndCache.mockRejectedValue(failure);

        const { result } = renderHook(() => useDataCache(KEY, URL));

        // Initial state while the fetch is in flight
        expect(result.current.loading).toBe(true);
        expect(result.current.data).toBeNull();
        expect(result.current.error).toBeNull();

        // The failure must land in `error` — previously it was swallowed and
        // the hook settled on { data: null, loading: false, error: null }.
        await waitFor(() => expect(result.current.error).toBe(failure));
        expect(result.current.loading).toBe(false);
        expect(result.current.data).toBeNull();
    });

    it('retry re-fetches after a failure and recovers', async () => {
        const failure = new Error('The operation was aborted.');
        const recovered = [{ index: 'fire-bolt', name: 'Fire Bolt' }];
        fetchAndCache.mockRejectedValueOnce(failure).mockResolvedValueOnce(recovered);

        const { result } = renderHook(() => useDataCache(KEY, URL));

        await waitFor(() => expect(result.current.error).toBe(failure));

        // act()-wrapped: React 19 does not flush setter updates outside act
        act(() => {
            result.current.retry();
        });

        // The retry clears the error immediately...
        expect(result.current.error).toBeNull();

        // ...and the bumped attempt counter re-runs the effect, genuinely
        // refetching (fetchAndCache never caches a rejected result).
        await waitFor(() => expect(result.current.data).toEqual(recovered));
        expect(result.current.loading).toBe(false);
        expect(result.current.error).toBeNull();
        expect(fetchAndCache).toHaveBeenCalledTimes(2);
        expect(fetchAndCache).toHaveBeenLastCalledWith(KEY, URL);
    });

    it('keeps error null on a successful fetch', async () => {
        const data = [{ index: 'goblin', name: 'Goblin' }];
        fetchAndCache.mockResolvedValue(data);

        const { result } = renderHook(() => useDataCache(KEY, URL));

        await waitFor(() => expect(result.current.data).toEqual(data));
        expect(result.current.loading).toBe(false);
        expect(result.current.error).toBeNull();
    });
});