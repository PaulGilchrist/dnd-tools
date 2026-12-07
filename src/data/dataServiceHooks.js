import { useState, useEffect } from 'react';
import { fetchAndCache } from './dataServiceCore.js';
import { dataCache, getBaseUrl } from './dataServiceUtils.js';

// Hook to fetch and cache data lazily
export function useDataCache(key, url) {
    const [cached, setCached] = useState(() => dataCache[key]);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(!cached);
    const [error] = useState(null);

    // Always call useEffect (required by Rules of Hooks)
    useEffect(() => {
        // Sync cached state when key changes (e.g. version switch)
        const cachedData = dataCache[key];
        setCached(cachedData); // eslint-disable-line react-hooks/set-state-in-effect
        if (cachedData) {
            setData(cachedData);
            setLoading(false);
            return;
        }

        let cancelled = false;
        (async () => {
            try {
                const result = await fetchAndCache(key, url);
                if (!cancelled) {
                    setData(result);
                    setLoading(false);
                }
            } catch {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        })();
        return () => { cancelled = true; };
    }, [key, url]);

    // Early return for cached data (after all hooks)
    if (cached) {
        return { data: cached, loading: false, error: null };
    }

    return { data, loading, error };
}

// Individual hooks for each data type
export function useAbilityScores() {
    return useDataCache('abilityScores', getBaseUrl() + 'data/ability-scores.json');
}

export function useConditions() {
    return useDataCache('conditions', getBaseUrl() + 'data/conditions.json');
}

export function useEquipment() {
    return useDataCache('equipment', getBaseUrl() + 'data/equipment.json');
}

export function useFeats() {
    return useDataCache('feats', getBaseUrl() + 'data/feats.json');
}

export function useLocations() {
    return useDataCache('locations', getBaseUrl() + 'data/locations.json');
}

export function useMagicItems() {
    return useDataCache('magicItems', getBaseUrl() + 'data/magic-items.json');
}

export function useMonsters() {
    return useDataCache('monsters', getBaseUrl() + 'data/monsters.json');
}

export function useMonsterTypes() {
    return useDataCache('monsterTypes', getBaseUrl() + 'data/monster-types.json');
}

export function useMonsterSubtypes() {
    return useDataCache('monsterSubtypes', getBaseUrl() + 'data/monster-subtypes.json');
}

// npc-names.json is the shared, upstream-authoritative name bank (dnd-campaign-suite owns it).
// Object-shaped: { "Race": { male: [], female: [], family?: [], familyType?: string } }.
export function useNames() {
    return useDataCache('names', getBaseUrl() + 'data/npc-names.json');
}

// building-names.json holds the non-race name banks ({ "tavern": { first: [], second: [] } }).
export function useBuildingNames() {
    return useDataCache('buildingNames', getBaseUrl() + 'data/building-names.json');
}

export function usePlayerClasses() {
    return useDataCache('playerClasses', getBaseUrl() + 'data/classes.json');
}

export function useRaces() {
    return useDataCache('races', getBaseUrl() + 'data/races.json');
}

export function useRules() {
    return useDataCache('rules', getBaseUrl() + 'data/rules.json');
}

export function useSpells() {
    return useDataCache('spells', getBaseUrl() + 'data/spells.json');
}

export function use2024Spells() {
    return useDataCache('spells2024', getBaseUrl() + 'data/2024/spells.json');
}

export function useWeaponProperties() {
    return useDataCache('weaponProperties', getBaseUrl() + 'data/weapon-properties.json');
}

export function use2024Classes() {
    return useDataCache('classes2024', getBaseUrl() + 'data/2024/classes.json');
}

export function use2024Races() {
    return useDataCache('races2024', getBaseUrl() + 'data/2024/races.json');
}

export function use2024Backgrounds() {
    return useDataCache('backgrounds2024', getBaseUrl() + 'data/2024/backgrounds.json');
}

export function use2024Feats() {
    return useDataCache('feats2024', getBaseUrl() + 'data/2024/feats.json');
}

export function useWeaponMastery2024() {
    return useDataCache('weaponMastery2024', getBaseUrl() + 'data/2024/weapon-mastery.json');
}

export function use2024Maneuvers() {
    return useDataCache('maneuvers2024', getBaseUrl() + 'data/2024/maneuvers.json');
}

export function useFightingStyles() {
    return useDataCache('fightingStyles', getBaseUrl() + 'data/fighting-styles.json');
}

export function useWildMagicSurge() {
    return useDataCache('wildMagicSurge', getBaseUrl() + 'data/wild-magic-surge.json');
}
