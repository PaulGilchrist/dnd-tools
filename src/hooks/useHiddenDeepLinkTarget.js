import { useMemo } from 'react';

/**
 * Detects a deep-link target (?index=) that exists in the lane's data but is
 * excluded by the lane's active filter(s) — the "silent no-op deep link"
 * case where the target card never renders. Purely diagnostic: this hook
 * never reads or changes filters; lanes render DeepLinkHiddenNotice with a
 * user-initiated reveal action when the target is hidden.
 *
 * @param {string} targetIndex - Normalized ?index= value ('' when absent)
 * @param {Array} items - Lane items BEFORE filtering (bookmarks merged)
 * @param {Function} passesFilter - Lane filter predicate: (item) => boolean
 * @returns {Object|null} The hidden target item, or null when there is
 *   nothing to report (no target, target absent from data, or target passes)
 */
export function useHiddenDeepLinkTarget(targetIndex, items, passesFilter) {
    return useMemo(() => {
        if (!targetIndex || !items || items.length === 0) {
            return null;
        }
        const target = items.find((item) => item.index === targetIndex);
        if (!target || passesFilter(target)) {
            return null;
        }
        return target;
    }, [targetIndex, items, passesFilter]);
}