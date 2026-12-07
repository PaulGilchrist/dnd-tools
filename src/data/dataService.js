// Backward-compatible barrel — all existing imports from './dataService' continue to work

// Core caching layer
export { dataCache, loadingPromises } from './dataServiceUtils.js';
export { fetchAndCache } from './dataServiceCore.js';

// Hooks (core + 25 individual)
export {
    useDataCache,
    useAbilityScores,
    useConditions,
    useEquipment,
    useFeats,
    useLocations,
    useMagicItems,
    useMonsters,
    useMonsterTypes,
    useMonsterSubtypes,
    useNames,
    useBuildingNames,
    usePlayerClasses,
    useRaces,
    useRules,
    useSpells,
    use2024Spells,
    useWeaponProperties,
    use2024Classes,
    use2024Races,
    use2024Backgrounds,
    use2024Feats,
    useWeaponMastery2024,
    use2024Maneuvers,
    useFightingStyles,
    useWildMagicSurge,
} from './dataServiceHooks.js';

// Utilities + test helpers
export { getBaseUrl, sort, handleError, __clearCache } from './dataServiceUtils.js';
