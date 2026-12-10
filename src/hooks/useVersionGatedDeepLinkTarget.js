import { useEffect, useMemo, useState } from 'react';
import { fetchAndCache } from '../data/dataServiceCore.js';
import { getBaseUrl } from '../data/dataServiceUtils.js';
import { getVersionedDataConfig } from './useVersionedData.js';
import { slugify } from '../utils/slug.js';
import { slugifyRaceName, getSubraceKey } from '../utils/raceUtils.js';

const siblingVersionOf = { '5e': '2024', '2024': '5e' };

const keyByIndex = (item) => item.index;

// The races lane keys on TWO schemes: 5e races carry an `index`, while
// `2024/races.json` has none and cards key on the slugified name
// (slugifyRaceName — see raceUtils.js and Races.jsx's raceId derivation).
// Matching the same key space the lane writes to `?index=` lets the lookup
// resolve in both directions (half-elf under 2024 matches the 5e `index`;
// aasimar under 5e matches the 2024 name slug) — and keeps an in-version
// name-keyed race (e.g. dragonborn under 2024) from reading as version-gated.
// The key is version-agnostic: index presence picks the scheme, so the same
// function works for the active AND the lazily-fetched sibling dataset.
const keyRace = (item) => (item.index ? slugify(item.index) : slugifyRaceName(item.name));

// Races deep links address TWO tiers: the race itself AND its subraces (the
// subrace elements carry the same key scheme — getSubraceKey). Two passes keep
// the tiers strict: a race-level match always wins over a subrace-level one,
// mirroring the lore lane's type-group-before-subtype ordering (MonsterLore.jsx).
// The match returns the matched ENTITY — the subrace itself when a subrace key
// hit, so the gated notice names the subrace, not its parent race.
const findRaceOrSubrace = (items, targetIndex) => {
    for (const race of items) {
        if (keyRace(race) === targetIndex) return race;
    }
    for (const race of items) {
        const subrace = (race.subraces || []).find((entry) => getSubraceKey(entry) === targetIndex);
        if (subrace) return subrace;
    }
    return null;
};

const findItemByKey = (items, targetIndex) => items.find((item) => keyByIndex(item) === targetIndex) || null;

const finderFor = (entity) => (entity === 'races' ? findRaceOrSubrace : findItemByKey);

/**
 * Detects a deep-link target (?index=) that exists in the lane's data for the
 * OTHER rule version but is gated out of the ACTIVE version's dataset — the
 * cross-version "silent no-op deep link" case (e.g. a 2024-only spell loaded
 * under 5e). Complements useHiddenDeepLinkTarget (user-filter hides): that
 * hook only sees targets present in the active version's `items`, so a
 * version-gated target needs the sibling version's dataset to be checked.
 *
 * The races entity matches BOTH tiers its deep links address: race-level keys
 * and subrace-level keys (findRaceOrSubrace) — an in-version subrace key (e.g.
 * hill-dwarf under 5e) counts as PRESENT and never fetches the sibling, while
 * a cross-version subrace key resolves to the SUBRACE entity for the notice.
 *
 * The sibling dataset is fetched lazily through the shared data cache
 * (fetchAndCache) ONLY when a target index is present and missing from the
 * active items — normal page loads never pay for it, and the warm cache makes
 * the subsequent rule-version switch instant. Purely diagnostic: this hook
 * never changes the rule version; lanes render VersionGatedContentNotice with
 * a user-initiated switch action when the target is version-gated.
 *
 * @param {string} targetIndex - Normalized ?index= value ('' when absent)
 * @param {Array} items - Lane items for the ACTIVE rule version
 * @param {string} ruleVersion - Active rule version ('5e' or '2024')
 * @param {string} entity - Versioned entity name (see useVersionedData)
 * @returns {Object|null} { target, contentVersion } when the target exists
 *   only in the sibling version's data, or null when there is nothing to
 *   report (no target, target present in active data, absent from both
 *   versions, sibling data still loading, or lookup failed)
 */
export function useVersionGatedDeepLinkTarget(targetIndex, items, ruleVersion, entity) {
    const [siblingItems, setSiblingItems] = useState(null);
    const contentVersion = siblingVersionOf[ruleVersion] || null;
    const siblingConfig = contentVersion ? getVersionedDataConfig(entity, contentVersion) : null;
    const findTarget = finderFor(entity);
    const presentInActiveData = Boolean(
        targetIndex && items && findTarget(items, targetIndex)
    );

    useEffect(() => {
        if (!targetIndex || !items || items.length === 0 || presentInActiveData || !siblingConfig) {
            return undefined;
        }
        let cancelled = false;
        fetchAndCache(siblingConfig.cacheKey, getBaseUrl() + siblingConfig.path)
            .then((data) => {
                if (!cancelled) {
                    setSiblingItems(data);
                }
            })
            .catch(() => {
                // Sibling lookup is best-effort: on failure the lane keeps its
                // no-notice behavior (same precedent as useDataCache's catch).
            });
        return () => { cancelled = true; };
    }, [targetIndex, items, presentInActiveData, siblingConfig, findTarget]);

    return useMemo(() => {
        if (!targetIndex || !items || items.length === 0 || presentInActiveData || !siblingItems) {
            return null;
        }
        const target = findTarget(siblingItems, targetIndex);
        return target ? { target, contentVersion } : null;
    }, [targetIndex, items, presentInActiveData, siblingItems, contentVersion, findTarget]);
}