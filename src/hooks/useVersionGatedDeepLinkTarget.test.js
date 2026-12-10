import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useVersionGatedDeepLinkTarget } from './useVersionGatedDeepLinkTarget';

// fetchAndCache is the shared data-cache layer (single export) — full
// replacement is safe here; the real module is pure caching around fetch.
vi.mock('../data/dataServiceCore', () => ({
    fetchAndCache: vi.fn(),
}));

const { fetchAndCache } = await import('../data/dataServiceCore');

const activeSpells5e = [
    { index: 'fire-bolt', name: 'Fire Bolt' },
    { index: 'acid-arrow', name: 'Acid Arrow' },
];
const siblingSpells2024 = [
    { index: 'arcane-vigor', name: 'Arcane Vigor' },
    { index: 'fire-bolt', name: 'Fire Bolt' },
];

describe('useVersionGatedDeepLinkTarget', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        fetchAndCache.mockResolvedValue([]);
    });

    it('returns null and does not fetch when there is no target index', () => {
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('', activeSpells5e, '5e', 'spells')
        );
        expect(result.current).toBeNull();
        expect(fetchAndCache).not.toHaveBeenCalled();
    });

    it('returns null and does not fetch when the target is in the active version data', () => {
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('fire-bolt', activeSpells5e, '5e', 'spells')
        );
        expect(result.current).toBeNull();
        expect(fetchAndCache).not.toHaveBeenCalled();
    });

    it('returns null and does not fetch while items is empty (data still loading)', () => {
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('arcane-vigor', [], '5e', 'spells')
        );
        expect(result.current).toBeNull();
        expect(fetchAndCache).not.toHaveBeenCalled();
    });

    it('fetches the sibling dataset and reports a 2024-only target under 5e', async () => {
        fetchAndCache.mockResolvedValue(siblingSpells2024);

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('arcane-vigor', activeSpells5e, '5e', 'spells')
        );

        await waitFor(() => expect(result.current).toEqual({
            target: { index: 'arcane-vigor', name: 'Arcane Vigor' },
            contentVersion: '2024',
        }));
        expect(fetchAndCache).toHaveBeenCalledWith(
            'spells2024',
            expect.stringContaining('data/2024/spells.json')
        );
    });

    it('symmetrically reports a 5e-only target under 2024 (contentVersion 5e)', async () => {
        fetchAndCache.mockResolvedValue(activeSpells5e);

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('acid-arrow', siblingSpells2024, '2024', 'spells')
        );

        await waitFor(() => expect(result.current).toEqual({
            target: { index: 'acid-arrow', name: 'Acid Arrow' },
            contentVersion: '5e',
        }));
        expect(fetchAndCache).toHaveBeenCalledWith(
            'spells',
            expect.stringContaining('data/spells.json')
        );
    });

    it('returns null when the target is absent from BOTH versions', async () => {
        fetchAndCache.mockResolvedValue(siblingSpells2024);

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('nonexistent', activeSpells5e, '5e', 'spells')
        );

        // Let the sibling lookup settle, then confirm no notice-worthy result.
        await waitFor(() => expect(fetchAndCache).toHaveBeenCalled());
        expect(result.current).toBeNull();
    });

    it('returns null (no crash) when the sibling lookup fails', async () => {
        fetchAndCache.mockRejectedValue(new Error('network down'));

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('arcane-vigor', activeSpells5e, '5e', 'spells')
        );

        await waitFor(() => expect(fetchAndCache).toHaveBeenCalled());
        expect(result.current).toBeNull();
    });

    it('returns null and does not fetch for an unknown entity', () => {
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('arcane-vigor', activeSpells5e, '5e', 'not-an-entity')
        );
        expect(result.current).toBeNull();
        expect(fetchAndCache).not.toHaveBeenCalled();
    });
});