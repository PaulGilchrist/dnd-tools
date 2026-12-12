import { useState, useEffect } from 'react';
import { LOCAL_STORAGE_KEYS, getLocalStorageItem, setLocalStorageItem, sanitizeFilter } from '../utils/localStorage';
import { normalizeBookmarkedFilterValue } from '../utils/bookmarkedFilter';
import { parseChallengeRating } from '../utils/monsterUtils';
import { paramsToFilter } from '../utils/monsterFilterUrl';

// Exported so lanes can reset to the canonical defaults — e.g. the
// deep-link "reveal" action in MonsterSearch.
// Note: the environment filter UI was removed in commit 33a6b96; stale
// persisted `environment` keys from that era are dropped by sanitizeFilter
// on load (it keeps only default keys).
// xpMax covers the consolidated dataset's max XP (155,000 — the six CR-30
// monsters: Archlich/Godzilla/Jormungandr/Tarrasque/Tiamat/Typhon), so the
// default XP cap cannot silently contradict the CR axis (max 30) the way the
// old 150,000 cap did (bug-monster-default-xp-cap-hides-cr30). The ''
// cleared-input sentinel in showMonster maps to the same value. Drift is
// locked by useMonsterFilter.defaultXpCap.test.js against monsters.json.
export const MONSTER_DEFAULT_FILTER = {
    bookmarked: 'All',
    challengeRatingMin: 0,
    challengeRatingMax: 30,
    name: '',
    size: 'All',
    type: 'All',
    xpMin: 0,
    xpMax: 155000,
};

/**
 * Monster filter hook that works with the consolidated monster data.
 *
 * Load precedence (share-link parity, 2026-12-12 run 51): URL filter params
 * (when `searchParams` is passed — mount-only load, the accepted scope for
 * the sibling lanes), then the persisted monsterFilter, then the defaults
 * (+ optional initialFilter). The URL path clamps at the boundary via
 * monsterFilterUrl.paramsToFilter and normalizes the legacy 'Bookmarked'
 * value like the storage path.
 *
 * @param {Object} opts
 * @param {Object} [opts.initialFilter] - Override default filter values
 * @param {URLSearchParams} [opts.searchParams] - The lane's router search
 *   params; when present and carrying filter params, they take precedence
 *   over the persisted filter on mount
 * @returns {{ filter: Object, setFilter: Function, updateFilter: Function, showMonster: Function }}
 */
export function useMonsterFilter({ initialFilter, searchParams } = {}) {
    const storageKey = LOCAL_STORAGE_KEYS.MONSTER_FILTER;

    const [filter, setFilter] = useState(() => {
        // URL params take precedence over the persisted filter (spells
        // loadSpellFilter precedence, mount-only). paramsToFilter returns
        // null when the address bar carries no filter params.
        if (searchParams) {
            const fromUrl = paramsToFilter(searchParams, MONSTER_DEFAULT_FILTER);
            if (fromUrl) {
                return { ...fromUrl, bookmarked: normalizeBookmarkedFilterValue(fromUrl.bookmarked) };
            }
        }

        // Try to load from localStorage on initial mount
        const savedFilter = getLocalStorageItem(storageKey);
        if (savedFilter) {
            try {
                const sanitized = sanitizeFilter(MONSTER_DEFAULT_FILTER, savedFilter);
                // Normalize the legacy pre-refactor 'Bookmarked' value to
                // 'true' (same Bookmarked Only meaning — this lane's pre-
                // refactor FilterControls persisted the literal) so the
                // select and showMonster agree; the mount-time save below
                // persists the normalized value.
                return { ...sanitized, bookmarked: normalizeBookmarkedFilterValue(sanitized.bookmarked) };
            } catch (e) {
                console.error('Failed to parse saved filter:', e);
            }
        }

        return { ...MONSTER_DEFAULT_FILTER, ...initialFilter };
    });

    // Save to localStorage whenever filter changes
    useEffect(() => {
        setLocalStorageItem(storageKey, filter);
    }, [filter, storageKey]);

    /**
     * Predicate that checks if a monster matches the current filter.
     * Works against the consolidated monster dataset (5e + 2024 shapes).
     */
    const showMonster = (monster) => {
        // Bookmarked filter — 'false' is "Not Bookmarked" (hide bookmarked
        // monsters); 'true' (Bookmarked Only) and the legacy pre-refactor
        // value 'Bookmarked' require a bookmark; 'All' is a no-op.
        if (filter.bookmarked === 'false') {
            if (monster.bookmarked) {
                return false;
            }
        } else if (filter.bookmarked !== 'All' && !monster.bookmarked) {
            return false;
        }

        // Challenge rating range
        const cr = parseChallengeRating(monster.challenge_rating);
        const crMin = filter.challengeRatingMin === '' ? 0 : filter.challengeRatingMin;
        const crMax = filter.challengeRatingMax === '' ? 30 : filter.challengeRatingMax;
        if (cr < crMin || cr > crMax) {
            return false;
        }

        // Name filter (case-insensitive)
        if (filter.name !== '' && !monster.name.toLowerCase().includes(filter.name.toLowerCase())) {
            return false;
        }

        // Size filter — case-insensitive (Gas Spore stores "large") and
        // compound-tolerant ("Medium or Small" matches both Medium and Small,
        // like the 10 stat blocks that allow either size).
        if (filter.size !== 'All') {
            const sizes = String(monster.size || '').toLowerCase().split(/\s+or\s+/);
            if (!sizes.includes(filter.size.toLowerCase())) {
                return false;
            }
        }

        // Type filter
        if (filter.type !== 'All' && monster.type.toLowerCase() !== filter.type.toLowerCase()) {
            return false;
        }

        // XP range — '' is the cleared-input sentinel and maps to the
        // documented default (155,000 = the dataset max, keeping the CR-30
        // slice reachable when the field is cleared).
        const xpMin = filter.xpMin === '' ? 0 : filter.xpMin;
        const xpMax = filter.xpMax === '' ? 155000 : filter.xpMax;
        if (monster.xp < xpMin || monster.xp > xpMax) {
            return false;
        }

        return true;
    };

    const updateFilter = (key, value) => {
        setFilter((prevFilter) => ({
            ...prevFilter,
            [key]: value,
        }));
    };

    return {
        filter,
        setFilter,
        updateFilter,
        showMonster,
    };
}
