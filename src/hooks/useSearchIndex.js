import { useMemo } from 'react';
import { useVersionedData } from './useVersionedData';
import { useMonsters, useMagicItems, useEquipment } from '../data/dataServiceHooks';

export const MAX_RESULTS = 50;

/**
 * Flat, searchable index for the global command palette (Plan 03, item 3).
 * Built lazily — the palette component only mounts while open, so these data
 * hooks run on demand rather than at app start. Spells are version-aware;
 * monsters / magic items / equipment are shared across rule versions.
 * Filters entries by `query` (case-insensitive substring of the name; an
 * empty or whitespace-only query matches everything) and returns the display
 * slice alongside the TRUE total match count, so consumers can surface
 * truncation ("Showing 50 of 55 matches") instead of capping silently.
 * @param {string} [query] - substring matched against entry names
 * @param {number} [maxResults] - display cap (defaults to MAX_RESULTS)
 * @returns {{ results: Array<{type: string, name: string, path: string}>, totalMatches: number }}
 */
export function useSearchIndex(query = '', maxResults = MAX_RESULTS) {
    const { data: spells } = useVersionedData('spells');
    const { data: monsters } = useMonsters();
    const { data: magicItems } = useMagicItems();
    const { data: equipment } = useEquipment();

    const entries = useMemo(() => {
        const list = [];
        (spells || []).forEach((spell) => {
            list.push({ type: 'Spell', name: spell.name, path: `/spells?index=${spell.index}` });
        });
        (monsters || []).forEach((monster) => {
            list.push({ type: 'Monster', name: monster.name, path: `/monsters/search?index=${monster.index}` });
        });
        (magicItems || []).forEach((item) => {
            list.push({ type: 'Magic item', name: item.name, path: `/magic-items?index=${item.index}` });
        });
        (equipment || []).forEach((item) => {
            list.push({ type: 'Equipment', name: item.name, path: `/equipment-items?index=${item.index}` });
        });
        return list;
    }, [spells, monsters, magicItems, equipment]);

    return useMemo(() => {
        const q = query.trim().toLowerCase();
        const matched = q
            ? entries.filter((entry) => entry.name.toLowerCase().includes(q))
            : entries;
        return { results: matched.slice(0, maxResults), totalMatches: matched.length };
    }, [entries, query, maxResults]);
}