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

            expect(result.current).toContainEqual({
                type: 'Spell',
                name: 'Fireball',
                path: '/spells?index=fireball',
            });
        });

        it('includes ?index= in monster entry paths', () => {
            mockMonstersState.data = [{ index: 'adult-black-dragon', name: 'Adult Black Dragon' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toContainEqual({
                type: 'Monster',
                name: 'Adult Black Dragon',
                path: '/monsters/search?index=adult-black-dragon',
            });
        });

        it('includes ?index= in magic item entry paths', () => {
            mockMagicItemsState.data = [{ index: 'rope_of_climbing', name: 'Rope of Climbing' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toContainEqual({
                type: 'Magic item',
                name: 'Rope of Climbing',
                path: '/magic-items?index=rope_of_climbing',
            });
        });

        it('includes ?index= in equipment entry paths', () => {
            mockEquipmentState.data = [{ index: 'longsword', name: 'Longsword' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toContainEqual({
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

            expect(result.current).toHaveLength(4);
            result.current.forEach((entry) => {
                expect(entry.path).toMatch(/\?index=.+/);
            });
        });
    });

    describe('empty and missing data', () => {
        it('returns an empty array when all datasets are null', () => {
            mockSpellsState.data = null;
            mockMonstersState.data = null;
            mockMagicItemsState.data = null;
            mockEquipmentState.data = null;

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toEqual([]);
        });

        it('returns an empty array when all datasets are empty', () => {
            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toEqual([]);
        });
    });
});