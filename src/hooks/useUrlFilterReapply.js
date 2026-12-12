import { useEffect } from 'react';

// Back/Forward onto a filter-param URL re-applies that filter — extracted
// from the spells-private hook (bug-spells-url-filter-params-not-reapplied-
// on-back, acc4acc) and generalized for the sibling lanes (monsters/search,
// magic-items, equipment): their URL-param filter load was mount-only (the
// useState initializers in useMonsterFilter / MagicItems / EquipmentItems),
// so Back onto a param-carrying entry left the address bar asserting a
// filter the UI visibly ignored until a manual reload (2026-12-12 run-53
// backlog). The mount initializer path stays intact — this hook only re-runs
// the lane's SAME URL-precedence load on location change.
//
// Contract per consumer (the four filter lanes):
//   - hasFilterParams gate: the typed-filter path never carries URL params,
//     so the effect can never fight typing;
//   - loadFilter(filterKey, searchParams): the lane's mount loader — URL
//     takes precedence over storage, then defaults, boundary clamps included
//     (loadSpellFilter / loadMonsterFilter / loadMagicItemsFilter /
//     loadEquipmentFilter);
//   - field-wise String-equality bail-out (functional updater): idempotent —
//     a matching filter bails, so a mount load, a StrictMode re-run, or a
//     re-apply-then-noop causes no state/storage churn.
// searchParams is useMemo'd on location.search in the installed
// react-router 7.18.7 dist — safe as an effect dep. The remaining params are
// passed in because exhaustive-deps cannot prove their stability; every lane
// supplies stable module-level references, so the effect fires only on real
// filterKey/searchParams changes.

/**
 * Re-apply a lane's URL filter params when the location's search changes.
 *
 * @param {Object} options
 * @param {string} options.filterKey - the lane's filter storage key (version-
 *   aware for spells), passed through to the loader
 * @param {URLSearchParams} options.searchParams - the lane's router search params
 * @param {Function} options.setFilter - the lane's filter state setter
 * @param {Function} options.hasFilterParams - the lane's filter-param presence
 *   check (its *FilterUrl module)
 * @param {Function} options.loadFilter - the lane's URL-precedence loader,
 *   (filterKey, searchParams) => filter
 * @param {Object} options.defaults - the lane's default filter (the bail-out's
 *   field set)
 */
export function useUrlFilterReapply({ filterKey, searchParams, setFilter, hasFilterParams, loadFilter, defaults }) {
    useEffect(() => {
        if (!hasFilterParams(searchParams)) {
            return;
        }
        const next = loadFilter(filterKey, searchParams);
        setFilter((prev) => (Object.keys(defaults).every((key) => String(prev[key]) === String(next[key])) ? prev : next));
    }, [filterKey, searchParams, setFilter, hasFilterParams, loadFilter, defaults]);
}
