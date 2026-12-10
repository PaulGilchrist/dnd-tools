import { useMemo } from 'react';
import { useVersionedData } from './useVersionedData';
import { useMonsters, useMagicItems, useEquipment } from '../data/dataServiceHooks';

export const MAX_RESULTS = 50;

/**
 * Relevance tiers for palette matches: 0 = exact name match, 1 = name starts
 * with the query, 2 = any other (substring) match. Case-insensitive; `q` is
 * expected trimmed/lowercased by the caller.
 * @param {string} name - entry name
 * @param {string} q - normalized query
 * @returns {number} relevance tier (lower = more relevant)
 */
function relevanceTier(name, q) {
    const lowerName = name.toLowerCase();
    if (lowerName === q) return 0;
    if (lowerName.startsWith(q)) return 1;
    return 2;
}

/**
 * Filters palette entries by `query` (case-insensitive substring of the name;
 * an empty or whitespace-only query matches everything, unchanged) and sorts
 * the matches by relevance: exact name match first, then prefix matches, then
 * remaining substring matches. The tier comparison falls back to the ORIGINAL
 * data order, so ranking is deterministic and stable within a tier — it does
 * not rely on the engine's sort stability. Pure function; exported for tests.
 * @param {Array<{type: string, name: string, path: string}>} entries - data-ordered index
 * @param {string} query - raw query (trimmed + lowercased internally)
 * @returns {Array<{type: string, name: string, path: string}>} ranked matches
 */
export function rankMatches(entries, query) {
    const q = query.trim().toLowerCase();
    const matched = q
        ? entries.filter((entry) => entry.name.toLowerCase().includes(q))
        : entries;
    if (!q) {
        return matched;
    }
    return matched
        .map((entry, order) => ({ entry, order, tier: relevanceTier(entry.name, q) }))
        .sort((a, b) => a.tier - b.tier || a.order - b.order)
        .map(({ entry }) => entry);
}

/**
 * Flat, searchable index for the global command palette (Plan 03, item 3).
 * Built lazily — the palette component only mounts while open, so these data
 * hooks run on demand rather than at app start. Spells are version-aware;
 * monsters / magic items / equipment are shared across rule versions.
 * Filters entries by `query` via `rankMatches` (case-insensitive substring of
 * the name, relevance-ranked: exact > prefix > substring, stable within tier)
 * and returns the display slice alongside the TRUE total match count, so
 * consumers can surface truncation ("Showing 50 of 55 matches") instead of
 * capping silently. The cap applies AFTER ranking, so it keeps the most
 * relevant entries.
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
        const ranked = rankMatches(entries, query);
        return { results: ranked.slice(0, maxResults), totalMatches: ranked.length };
    }, [entries, query, maxResults]);
}