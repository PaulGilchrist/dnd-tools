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

// Regression: bug-races-deeplink-missing-version-gated-notice — the races
// lane keys on TWO schemes: 5e races carry an `index`, while
// `2024/races.json` has none and cards key on the slugified name
// (slugifyRaceName). An index-only matcher could neither resolve a 2024-only
// target under 5e (no `index` to match) nor recognize an in-version
// name-keyed race as present (false-positive gated notice for, e.g.,
// dragonborn under 2024).
describe('useVersionGatedDeepLinkTarget — races dual keying', () => {
    const activeRaces2024 = [
        { name: 'Aasimar' },
        { name: 'Dragonborn' },
    ];
    const activeRaces5e = [
        { index: 'half-elf', name: 'Half-Elf' },
        { index: 'dragonborn', name: 'Dragonborn' },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        fetchAndCache.mockResolvedValue([]);
    });

    it('matches a 5e sibling race on its index (half-elf under 2024)', async () => {
        fetchAndCache.mockResolvedValue(activeRaces5e);

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('half-elf', activeRaces2024, '2024', 'races')
        );

        await waitFor(() => expect(result.current).toEqual({
            target: { index: 'half-elf', name: 'Half-Elf' },
            contentVersion: '5e',
        }));
        expect(fetchAndCache).toHaveBeenCalledWith(
            'races',
            expect.stringContaining('data/races.json')
        );
    });

    it('matches a 2024 sibling race on its slugified name — no index field (aasimar under 5e)', async () => {
        fetchAndCache.mockResolvedValue(activeRaces2024);

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('aasimar', activeRaces5e, '5e', 'races')
        );

        await waitFor(() => expect(result.current).toEqual({
            target: { name: 'Aasimar' },
            contentVersion: '2024',
        }));
        expect(fetchAndCache).toHaveBeenCalledWith(
            'races2024',
            expect.stringContaining('data/2024/races.json')
        );
    });

    it('treats a name-keyed in-version race as PRESENT — no fetch, no notice (dragonborn under 2024)', () => {
        // False-positive guard: an index-only matcher reads the 2024 dataset
        // as lacking `dragonborn` (no index field), fetches the 5e sibling,
        // finds it there, and would render a gated notice for a race that IS
        // in the active version.
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('dragonborn', activeRaces2024, '2024', 'races')
        );

        expect(result.current).toBeNull();
        expect(fetchAndCache).not.toHaveBeenCalled();
    });

    it('leaves non-race entities on the index-only matcher', async () => {
        // A spell whose NAME slugifies to the target but whose index differs
        // must NOT read as present — the name-slug fallback is races-only, so
        // the sibling lookup still runs (resolves to [] here → null).
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget(
                'acid-arrow',
                [{ index: 'fire-bolt', name: 'Acid Arrow' }],
                '5e',
                'spells'
            )
        );

        await waitFor(() => expect(fetchAndCache).toHaveBeenCalled());
        expect(result.current).toBeNull();
    });
});

// Regression: subrace deep-link improvement — the races lane's ?index= keys
// address BOTH tiers (race AND subrace). An in-version SUBRACE key must read as
// present (no sibling fetch, no notice for e.g. hill-dwarf under 5e), and a
// cross-version subrace key must resolve to the SUBRACE entity so the notice
// names the subrace ('Dark Elf'), not its parent race ('Dwarf').
describe('useVersionGatedDeepLinkTarget — races subrace tier', () => {
    const activeRaces5e = [
        {
            index: 'dwarf',
            name: 'Dwarf',
            subraces: [{ index: 'hill-dwarf', name: 'Hill Dwarf' }],
        },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        fetchAndCache.mockResolvedValue([]);
    });

    it('treats an in-version index-keyed subrace as PRESENT — no fetch, no notice (hill-dwarf under 5e)', () => {
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('hill-dwarf', activeRaces5e, '5e', 'races')
        );

        expect(result.current).toBeNull();
        expect(fetchAndCache).not.toHaveBeenCalled();
    });

    it('treats an in-version name-keyed subrace as PRESENT under 2024 too (no index field)', () => {
        const activeRaces2024 = [
            { name: 'Dwarf', subraces: [{ name: 'Hill Dwarf' }] },
        ];

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('hill-dwarf', activeRaces2024, '2024', 'races')
        );

        expect(result.current).toBeNull();
        expect(fetchAndCache).not.toHaveBeenCalled();
    });

    it('resolves a cross-version subrace key to the SUBRACE entity, not the parent race (cloud-giant under 5e)', async () => {
        fetchAndCache.mockResolvedValue([
            { name: 'Goliath', subraces: [{ name: 'Cloud Giant' }] },
        ]);

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('cloud-giant', activeRaces5e, '5e', 'races')
        );

        await waitFor(() => expect(result.current).toEqual({
            target: { name: 'Cloud Giant' },
            contentVersion: '2024',
        }));
        expect(fetchAndCache).toHaveBeenCalledWith(
            'races2024',
            expect.stringContaining('data/2024/races.json')
        );
    });

    it('a race-level match always wins over a subrace-level match (strict tier order)', async () => {
        // 'gamma' is BOTH a subrace name slug (of Alpha) and a race-level index —
        // the race tier must win, mirroring the lore lane's tiered resolution.
        fetchAndCache.mockResolvedValue([
            { name: 'Alpha', subraces: [{ name: 'Gamma' }] },
            { index: 'gamma', name: 'Gamma' },
        ]);

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('gamma', activeRaces5e, '5e', 'races')
        );

        await waitFor(() => expect(result.current).toEqual({
            target: { index: 'gamma', name: 'Gamma' },
            contentVersion: '2024',
        }));
    });
});