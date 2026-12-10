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

import { useSearchIndex } from './useSearchIndex';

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
});