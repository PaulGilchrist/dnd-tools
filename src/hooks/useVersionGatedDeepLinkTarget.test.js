// @maintained-by-ai 2026-12-13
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

    // The hook must never touch the sibling dataset unless a target index is
    // both present and missing from the ACTIVE version's data — normal loads
    // (no target) and still-loading lanes (empty items) pay nothing.
    it.each([
        ['no target index', '', activeSpells5e],
        ['target is present in the active data', 'fire-bolt', activeSpells5e],
        ['active items still loading (empty)', 'arcane-vigor', []],
    ])('returns null and does not fetch when %s', (_label, targetIndex, items) => {
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget(targetIndex, items, '5e', 'spells')
        );
        expect(result.current).toBeNull();
        expect(fetchAndCache).not.toHaveBeenCalled();
    });

    // Both directions of the version-gate check: the active and sibling
    // datasets swap roles symmetrically.
    it.each([
        {
            label: '2024-only target under 5e',
            targetIndex: 'arcane-vigor',
            activeItems: activeSpells5e,
            ruleVersion: '5e',
            siblingData: siblingSpells2024,
            expectedTarget: { index: 'arcane-vigor', name: 'Arcane Vigor' },
            contentVersion: '2024',
            cacheKey: 'spells2024',
            pathFrag: 'data/2024/spells.json',
        },
        {
            label: '5e-only target under 2024 (symmetric)',
            targetIndex: 'acid-arrow',
            activeItems: siblingSpells2024,
            ruleVersion: '2024',
            siblingData: activeSpells5e,
            expectedTarget: { index: 'acid-arrow', name: 'Acid Arrow' },
            contentVersion: '5e',
            cacheKey: 'spells',
            pathFrag: 'data/spells.json',
        },
    ])('fetches the sibling dataset and reports a $label', async ({
        targetIndex,
        activeItems,
        ruleVersion,
        siblingData,
        expectedTarget,
        contentVersion,
        cacheKey,
        pathFrag,
    }) => {
        fetchAndCache.mockResolvedValue(siblingData);

        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget(targetIndex, activeItems, ruleVersion, 'spells')
        );

        await waitFor(() => expect(result.current).toEqual({
            target: expectedTarget,
            contentVersion,
        }));
        expect(fetchAndCache).toHaveBeenCalledWith(
            cacheKey,
            expect.stringContaining(pathFrag)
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
// address BOTH tiers (race AND subrace). An in-version subrace key must read
// as present (no sibling fetch, no notice for e.g. hill-dwarf under 5e), and
// a cross-version subrace key must resolve to the SUBRACE entity so the
// notice names the subrace ('Cloud Giant'), not its parent race.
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

    it.each([
        ['index-keyed subrace under 5e', '5e', activeRaces5e],
        ['name-keyed subrace under 2024 (no index field)', '2024', [
            { name: 'Dwarf', subraces: [{ name: 'Hill Dwarf' }] },
        ]],
    ])('treats an in-version %s as PRESENT — no fetch, no notice (hill-dwarf)', (_label, ruleVersion, items) => {
        const { result } = renderHook(() =>
            useVersionGatedDeepLinkTarget('hill-dwarf', items, ruleVersion, 'races')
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