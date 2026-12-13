import { useMemo } from 'react';
import { useVersionedData } from './useVersionedData';
import {
    useMonsters,
    useMagicItems,
    useEquipment,
    useConditions,
    useFightingStyles,
    use2024Backgrounds,
    useWeaponMastery2024,
    use2024Maneuvers,
} from '../data/dataServiceHooks';
import { useRuleVersion } from '../context/RuleVersionContext';
import { slugify } from '../utils/slug';
import { slugifyRaceName } from '../utils/raceUtils';
import { filterByRuleVersion } from '../utils/equipmentRuleVersionFilter';
import { foldSmartQuotes } from '../utils/smartQuoteFold';

export const MAX_RESULTS = 50;

/**
 * Match normalization for palette queries and entry names: smart/curly
 * apostrophes fold to straight (macOS/iOS smart punctuation — "Arcanist's"
 * typed on a phone still matches the straight-apostrophe data name; shared
 * fold, see utils/smartQuoteFold.js), hyphens and spaces are EQUIVALENT, so
 * the URL-index form of a name ("arcane-hand") matches its display name
 * ("Arcane Hand") and vice versa; repeated whitespace collapses, so
 * "arcane  hand" matches too. Applied to BOTH sides, every equivalence is
 * symmetric and the relevance-tier semantics are unchanged (names without
 * smart quotes/hyphens/whitespace runs normalize to their lowercase form —
 * identity).
 * @param {string} text - raw query or entry name
 * @returns {string} lowercase, smart quotes→straight, hyphens→spaces, whitespace-collapsed, trimmed
 */
function normalizeForMatch(text) {
    return foldSmartQuotes(text)
        .toLowerCase()
        .replace(/-/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Relevance tiers for palette matches: 0 = exact name match, 1 = name starts
 * with the query, 2 = any other (substring) match. Normalization-aware; `q` is
 * expected normalized (see `normalizeForMatch`) by the caller.
 * @param {string} name - entry name
 * @param {string} q - normalized query
 * @returns {number} relevance tier (lower = more relevant)
 */
function relevanceTier(name, q) {
    const normalized = normalizeForMatch(name);
    if (normalized === q) return 0;
    if (normalized.startsWith(q)) return 1;
    return 2;
}

/**
 * Filters palette entries by `query` (case-insensitive substring of the name,
 * hyphens and spaces equivalent on both sides — see `normalizeForMatch`;
 * an empty or whitespace-only query matches everything, unchanged) and sorts
 * the matches by relevance: exact name match first, then prefix matches, then
 * remaining substring matches. The tier comparison falls back to the ORIGINAL
 * data order, so ranking is deterministic and stable within a tier — it does
 * not rely on the engine's sort stability. Pure function; exported for tests.
 * @param {Array<{type: string, name: string, path: string}>} entries - data-ordered index
 * @param {string} query - raw query (normalized internally)
 * @returns {Array<{type: string, name: string, path: string}>} ranked matches
 */
export function rankMatches(entries, query) {
    const q = normalizeForMatch(query);
    const matched = q
        ? entries.filter((entry) => normalizeForMatch(entry.name).includes(q))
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
 * hooks run on demand rather than at app start.
 *
 * Filter-lane datasets (spells/monsters/magic-items/equipment) keep their
 * original data order. Rules-lane datasets are appended after them, so the
 * within-tier tie-break order of the existing datasets is preserved.
 *
 * Version scoping mirrors the spell dataset: spells/feats/races/classes come
 * from `useVersionedData` and contribute ONLY the ACTIVE rule version's
 * entries. Equipment is version-scoped too — through the LANE's own shared
 * predicate (`filterByRuleVersion`, utils/equipmentRuleVersionFilter.js)
 * rather than useVersionedData, because the lane renders one shared dataset:
 * the index carries ONLY the entries the lane renders under the ACTIVE
 * version (exactly one "Potion of healing" per version; the 2024-tagged
 * Tools stay under both via the predicate's Tools carve-out), so a palette
 * result can never open a VersionGatedContentNotice dead end. The 2024-only
 * lanes (backgrounds/maneuvers/weapon mastery) have no sibling dataset —
 * their routes render under either rule version (with the Only2024ContentNotice
 * banner) — so they are indexed unconditionally. Conditions and fighting
 * styles are shared and appear under both versions.
 *
 * Deep-link ids derive the same way the lanes derive them: the feats lane keys
 * 2024 cards on slugify(name) and 5e cards on index (Feats.jsx), the races
 * lane on slugifyRaceName(name) under 2024 / slugify(index) under 5e
 * (Races.jsx), the maneuvers lane on slugify(name) (Maneuvers2024.jsx),
 * weapon mastery on slugify(name) (WeaponMastery2024.jsx), and fighting
 * styles on slugify(name) (FightingStyles.jsx).
 *
 * Filters entries by `query` via `rankMatches` (case-insensitive substring of
 * the name, hyphens and spaces equivalent on both sides; relevance-ranked:
 * exact > prefix > substring, stable within tier)
 * and returns the display slice alongside the TRUE total match count, so
 * consumers can surface truncation ("Showing 50 of 55 matches") instead of
 * capping silently. The cap applies AFTER ranking, so it keeps the most
 * relevant entries.
 * @param {string} [query] - substring matched against entry names
 *   (hyphens and spaces equivalent — "arcane-hand" matches "Arcane Hand")
 * @param {number} [maxResults] - display cap (defaults to MAX_RESULTS)
 * @returns {{ results: Array<{type: string, name: string, path: string}>, totalMatches: number, isLoading: boolean, hasError: boolean }}
 *   `isLoading` is true while ANY of the twelve datasets is unresolved (the
 *   cold-open window where the index is partial) and false once all have
 *   resolved — failed datasets settle their loading flag, so they never pin
 *   it; cached reopens start false. `hasError` is true once ANY dataset fetch
 *   has FAILED — its entries are absent from the index, so the shortened
 *   result set would otherwise read as "no matches" (run-38 backlog: a
 *   silently shrunk index with zero error affordance).
 */
export function useSearchIndex(query = '', maxResults = MAX_RESULTS) {
    const { ruleVersion } = useRuleVersion();
    const { data: spells, loading: spellsLoading, error: spellsError } = useVersionedData('spells');
    const { data: feats, loading: featsLoading, error: featsError } = useVersionedData('feats');
    const { data: races, loading: racesLoading, error: racesError } = useVersionedData('races');
    const { data: classes, loading: classesLoading, error: classesError } = useVersionedData('classes');
    const { data: monsters, loading: monstersLoading, error: monstersError } = useMonsters();
    const { data: magicItems, loading: magicItemsLoading, error: magicItemsError } = useMagicItems();
    const { data: equipment, loading: equipmentLoading, error: equipmentError } = useEquipment();
    const { data: backgrounds, loading: backgroundsLoading, error: backgroundsError } = use2024Backgrounds();
    const { data: weaponMasteries, loading: weaponMasteriesLoading, error: weaponMasteriesError } = useWeaponMastery2024();
    const { data: maneuvers, loading: maneuversLoading, error: maneuversError } = use2024Maneuvers();
    const { data: conditions, loading: conditionsLoading, error: conditionsError } = useConditions();
    const { data: fightingStyles, loading: fightingStylesLoading, error: fightingStylesError } = useFightingStyles();

    // True while ANY dataset is unresolved — a cold first open streams the
    // twelve fetches and the index grows beneath the consumer (run-37 backlog:
    // the partial list had no affordance). useDataCache settles loading:false
    // on ERROR too (its catch path), so a failed dataset never pins consumers
    // in the loading state; a cached hit returns loading:false synchronously,
    // so warm reopens never flash this.
    const isLoading =
        spellsLoading || featsLoading || racesLoading || classesLoading ||
        monstersLoading || magicItemsLoading || equipmentLoading ||
        backgroundsLoading || weaponMasteriesLoading || maneuversLoading ||
        conditionsLoading || fightingStylesLoading;

    // True once ANY dataset fetch FAILED (the lanes consume each hook's
    // `error` the same way — useDataCache's catch path). A failed dataset's
    // entries drop out of the index, so consumers get the flag to surface
    // "some results are unavailable" instead of letting the shortened result
    // set read as absent content (run-38 backlog).
    const hasError = Boolean(
        spellsError || featsError || racesError || classesError ||
        monstersError || magicItemsError || equipmentError ||
        backgroundsError || weaponMasteriesError || maneuversError ||
        conditionsError || fightingStylesError
    );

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
            // Version-scoped through the lane's OWN predicate (shared util —
            // see the hook docblock): the palette roster mirrors the lane's
            // rendered roster, so the same-named "Potion of healing" pair
            // never shows as two indistinguishable rows.
            if (!filterByRuleVersion(item, ruleVersion)) return;
            list.push({ type: 'Equipment', name: item.name, path: `/equipment-items?index=${item.index}` });
        });
        // Version-scoped rules datasets — keys mirror the lanes' own derivation
        // (Feats.jsx / Races.jsx): 2024 cards key on the slugified name, 5e on
        // the index. The versioned hook feeds only the ACTIVE version's data.
        (feats || []).forEach((feat) => {
            const key = ruleVersion === '2024' ? slugify(feat.name) : slugify(feat.index);
            list.push({ type: 'Feat', name: feat.name, path: `/rules/feats?index=${key}` });
        });
        (races || []).forEach((race) => {
            const key = ruleVersion === '2024' ? slugifyRaceName(race.name) : slugify(race.index);
            list.push({ type: 'Race', name: race.name, path: `/rules/races?index=${key}` });
        });
        (classes || []).forEach((playerClass) => {
            list.push({ type: 'Class', name: playerClass.name, path: `/rules/classes?index=${playerClass.index}` });
        });
        // 2024-only lanes — indexed unconditionally (see the hook docblock).
        (backgrounds || []).forEach((background) => {
            list.push({ type: 'Background', name: background.name, path: `/2024/rules/backgrounds?index=${background.index}` });
        });
        (maneuvers || []).forEach((maneuver) => {
            // No `index` field in the data — the lane keys cards on slugify(name).
            list.push({ type: 'Maneuver', name: maneuver.name, path: `/2024/rules/maneuvers?index=${slugify(maneuver.name)}` });
        });
        (weaponMasteries || []).forEach((mastery) => {
            // Flat list, no ?index= consumption — the param carries the lane's
            // DOM id: slugify(name) mirrors WeaponMastery2024.jsx's id derivation.
            list.push({ type: 'Weapon mastery', name: mastery.name, path: `/2024/rules/weapon-mastery?index=${slugify(mastery.name)}` });
        });
        // Shared rules datasets. Conditions carries TWO entries sharing index
        // "exhaustion" (5e/2024 variants) — dedupe by index so the palette
        // shows one result; the lane resolves the ACTIVE version's entry for
        // ?index=exhaustion. (Duplicate type+name+path would also collide as
        // React keys in the palette list.)
        const seenConditionIndexes = new Set();
        (conditions || []).forEach((condition) => {
            if (seenConditionIndexes.has(condition.index)) return;
            seenConditionIndexes.add(condition.index);
            list.push({ type: 'Condition', name: condition.name, path: `/rules/conditions?index=${condition.index}` });
        });
        (fightingStyles || []).forEach((style) => {
            // Flat list, no ?index= consumption — the param carries the lane's
            // DOM id: slugify(name) mirrors FightingStyles.jsx's id derivation.
            list.push({ type: 'Fighting style', name: style.name, path: `/rules/fighting-styles?index=${slugify(style.name)}` });
        });
        return list;
    }, [
        spells, monsters, magicItems, equipment,
        feats, races, classes,
        backgrounds, weaponMasteries, maneuvers,
        conditions, fightingStyles, ruleVersion,
    ]);

    return useMemo(() => {
        const ranked = rankMatches(entries, query);
        return { results: ranked.slice(0, maxResults), totalMatches: ranked.length, isLoading, hasError };
    }, [entries, query, maxResults, isLoading, hasError]);
}