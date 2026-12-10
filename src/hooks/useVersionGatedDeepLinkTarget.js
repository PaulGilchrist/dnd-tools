import { useEffect, useMemo, useState } from 'react';
import { fetchAndCache } from '../data/dataServiceCore.js';
import { getBaseUrl } from '../data/dataServiceUtils.js';
import { getVersionedDataConfig } from './useVersionedData.js';

const siblingVersionOf = { '5e': '2024', '2024': '5e' };

/**
 * Detects a deep-link target (?index=) that exists in the lane's data for the
 * OTHER rule version but is gated out of the ACTIVE version's dataset — the
 * cross-version "silent no-op deep link" case (e.g. a 2024-only spell loaded
 * under 5e). Complements useHiddenDeepLinkTarget (user-filter hides): that
 * hook only sees targets present in the active version's `items`, so a
 * version-gated target needs the sibling version's dataset to be checked.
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
    const presentInActiveData = Boolean(
        targetIndex && items && items.some((item) => item.index === targetIndex)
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
    }, [targetIndex, items, presentInActiveData, siblingConfig]);

    return useMemo(() => {
        if (!targetIndex || !items || items.length === 0 || presentInActiveData || !siblingItems) {
            return null;
        }
        const target = siblingItems.find((item) => item.index === targetIndex);
        return target ? { target, contentVersion } : null;
    }, [targetIndex, items, presentInActiveData, siblingItems, contentVersion]);
}