import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

// Mutable state objects so tests can change hook return values
const mockSpellsState = { data: [], loading: false };
const mockMonstersState = { data: [], loading: false };
const mockMagicItemsState = { data: [], loading: false };
const mockEquipmentState = { data: [], loading: false };

vi.mock('./useVersionedData', () => ({
    useVersionedData: vi.fn(() => mockSpellsState),
}));

vi.mock('../data/dataServiceHooks', () => ({
    useMonsters: vi.fn(() => mockMonstersState),
    useMagicItems: vi.fn(() => mockMagicItemsState),
    useEquipment: vi.fn(() => mockEquipmentState),
}));

import { useSearchIndex, rankMatches } from './useSearchIndex';

describe('useSearchIndex', () => {
    beforeEach(() => {
        mockSpellsState.data = [];
        mockMonstersState.data = [];
        mockMagicItemsState.data = [];
        mockEquipmentState.data = [];
    });

    describe('deep-link paths', () => {
        it('includes ?index= in spell entry paths', () => {
            mockSpellsState.data = [{ index: 'fireball', name: 'Fireball' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Spell',
                name: 'Fireball',
                path: '/spells?index=fireball',
            });
        });

        it('includes ?index= in monster entry paths', () => {
            mockMonstersState.data = [{ index: 'adult-black-dragon', name: 'Adult Black Dragon' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Monster',
                name: 'Adult Black Dragon',
                path: '/monsters/search?index=adult-black-dragon',
            });
        });

        it('includes ?index= in magic item entry paths', () => {
            mockMagicItemsState.data = [{ index: 'rope_of_climbing', name: 'Rope of Climbing' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Magic item',
                name: 'Rope of Climbing',
                path: '/magic-items?index=rope_of_climbing',
            });
        });

        it('includes ?index= in equipment entry paths', () => {
            mockEquipmentState.data = [{ index: 'longsword', name: 'Longsword' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Equipment',
                name: 'Longsword',
                path: '/equipment-items?index=longsword',
            });
        });

        it('never emits bare lane routes without ?index= for any entry type', () => {
            mockSpellsState.data = [{ index: 'fireball', name: 'Fireball' }];
            mockMonstersState.data = [{ index: 'adult-black-dragon', name: 'Adult Black Dragon' }];
            mockMagicItemsState.data = [{ index: 'rope_of_climbing', name: 'Rope of Climbing' }];
            mockEquipmentState.data = [{ index: 'longsword', name: 'Longsword' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toHaveLength(4);
            result.current.results.forEach((entry) => {
                expect(entry.path).toMatch(/\?index=.+/);
            });
        });
    });

    describe('empty and missing data', () => {
        it('returns an empty result set when all datasets are null', () => {
            mockSpellsState.data = null;
            mockMonstersState.data = null;
            mockMagicItemsState.data = null;
            mockEquipmentState.data = null;

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toEqual({ results: [], totalMatches: 0 });
        });

        it('returns an empty result set when all datasets are empty', () => {
            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toEqual({ results: [], totalMatches: 0 });
        });
    });

    describe('query filtering and result truncation', () => {
        const makeSpells = (count, prefix) =>
            Array.from({ length: count }, (_, i) => ({
                index: `${prefix.toLowerCase()}-${i}`,
                name: `${prefix} ${i}`,
            }));

        it('returns the whole index with totalMatches when the query is empty', () => {
            mockSpellsState.data = makeSpells(3, 'Fire');

            const { result } = renderHook(() => useSearchIndex(''));

            expect(result.current.totalMatches).toBe(3);
            expect(result.current.results).toHaveLength(3);
        });

        it('returns the true total match count alongside the capped slice', () => {
            mockSpellsState.data = [...makeSpells(55, 'Dragon'), ...makeSpells(5, 'Fire')];

            const { result } = renderHook(() => useSearchIndex('dragon'));

            expect(result.current.totalMatches).toBe(55);
            expect(result.current.results).toHaveLength(50);
        });

        it('does not truncate when matches fit within the cap', () => {
            mockSpellsState.data = makeSpells(10, 'Dragon');

            const { result } = renderHook(() => useSearchIndex('dragon'));

            expect(result.current.totalMatches).toBe(10);
            expect(result.current.results).toHaveLength(10);
        });

        it('matches case-insensitively on the name substring', () => {
            mockSpellsState.data = [
                { index: 'fire-ball', name: 'Fire Ball' },
                { index: 'shield', name: 'Shield' },
            ];

            const { result } = renderHook(() => useSearchIndex('FIRE'));

            expect(result.current.totalMatches).toBe(1);
            expect(result.current.results[0].name).toBe('Fire Ball');
        });

        it('treats a whitespace-only query as empty (no filtering)', () => {
            mockSpellsState.data = makeSpells(2, 'Fire');

            const { result } = renderHook(() => useSearchIndex('   '));

            expect(result.current.totalMatches).toBe(2);
            expect(result.current.results).toHaveLength(2);
        });

        it('honours a custom maxResults cap while still reporting the true total', () => {
            mockSpellsState.data = makeSpells(10, 'Fire');

            const { result } = renderHook(() => useSearchIndex('', 3));

            expect(result.current.results).toHaveLength(3);
            expect(result.current.totalMatches).toBe(10);
        });
    });

    describe('rankMatches (pure relevance ranking)', () => {
        const entry = (name, type = 'Spell') => ({
            type,
            name,
            path: `/spells?index=${name.toLowerCase().replace(/\s+/g, '-')}`,
        });

        it('puts an exact name match ahead of substring matches', () => {
            const entries = [
                entry('Delayed Blast Fireball'),
                entry('Fireball'),
                entry('Necklace of Fireballs', 'Magic item'),
            ];

            const ranked = rankMatches(entries, 'fireball');

            expect(ranked.map((e) => e.name)).toEqual([
                'Fireball',
                'Delayed Blast Fireball',
                'Necklace of Fireballs',
            ]);
        });

        it('ranks case-insensitively', () => {
            const entries = [entry('Delayed Blast Fireball'), entry('Fireball')];

            const ranked = rankMatches(entries, 'FIREBALL');

            expect(ranked[0].name).toBe('Fireball');
        });

        it('trims the query before matching and ranking', () => {
            const entries = [entry('Delayed Blast Fireball'), entry('Fireball')];

            const ranked = rankMatches(entries, '  fireball  ');

            expect(ranked[0].name).toBe('Fireball');
        });

        it('tiers exact > prefix > substring regardless of data order', () => {
            const entries = [
                entry('Delayed Blast Fireball'),
                entry('Fire Bolt'),
                entry('Fireball'),
                entry('Fire'),
                entry('Necklace of Fireballs', 'Magic item'),
            ];

            const ranked = rankMatches(entries, 'fire');

            expect(ranked.map((e) => e.name)).toEqual([
                'Fire',
                'Fire Bolt',
                'Fireball',
                'Delayed Blast Fireball',
                'Necklace of Fireballs',
            ]);
        });

        it('preserves data order within a tier (reverse-alphabetical input stays put)', () => {
            const entries = [
                entry('Wand of Fireballs', 'Magic item'),
                entry('Delayed Blast Fireball'),
                entry('Necklace of Fireballs', 'Magic item'),
            ];

            const ranked = rankMatches(entries, 'fireball');

            expect(ranked.map((e) => e.name)).toEqual([
                'Wand of Fireballs',
                'Delayed Blast Fireball',
                'Necklace of Fireballs',
            ]);
        });

        it('keeps equal-tier exact duplicates in data order', () => {
            const entries = [
                entry('Fireball', 'Spell'),
                entry('Fireball', 'Monster'),
            ];

            const ranked = rankMatches(entries, 'fireball');

            expect(ranked.map((e) => e.type)).toEqual(['Spell', 'Monster']);
        });

        it('returns the entries unchanged for an empty query', () => {
            const entries = [entry('Fireball'), entry('Shield')];

            expect(rankMatches(entries, '')).toEqual(entries);
        });

        it('returns the entries unchanged for a whitespace-only query', () => {
            const entries = [entry('Fireball'), entry('Shield')];

            expect(rankMatches(entries, '   ')).toEqual(entries);
        });
    });

    describe('relevance-ranked hook results', () => {
        it('ranks the exact match first across datasets for "fireball"', () => {
            mockSpellsState.data = [
                { index: 'delayed-blast-fireball', name: 'Delayed Blast Fireball' },
                { index: 'fireball', name: 'Fireball' },
            ];
            mockMagicItemsState.data = [{ index: 'necklace_of_fireballs', name: 'Necklace of Fireballs' }];

            const { result } = renderHook(() => useSearchIndex('fireball'));

            expect(result.current.results.map((e) => e.name)).toEqual([
                'Fireball',
                'Delayed Blast Fireball',
                'Necklace of Fireballs',
            ]);
            expect(result.current.totalMatches).toBe(3);
            expect(result.current.results[0]).toEqual({
                type: 'Spell',
                name: 'Fireball',
                path: '/spells?index=fireball',
            });
        });

        it('applies the cap AFTER ranking so the exact match survives truncation', () => {
            // 51 substring-tier matches ("Old Dragon N") then the exact match
            // LAST in data order — pre-ranking code would drop it from the slice.
            const filler = Array.from({ length: 51 }, (_, i) => ({
                index: `old-dragon-${i}`,
                name: `Old Dragon ${i}`,
            }));
            mockSpellsState.data = [...filler, { index: 'dragon', name: 'Dragon' }];

            const { result } = renderHook(() => useSearchIndex('dragon'));

            expect(result.current.totalMatches).toBe(52);
            expect(result.current.results).toHaveLength(50);
            expect(result.current.results[0].name).toBe('Dragon');
        });
    });
});